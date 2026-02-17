#!/usr/bin/env python3
"""
Theorem Parser for Theorem Dictionary Construction

This script analyzes scraped theorem data using pattern matching to:
- Classify theorem types
- Extract premise/conclusion structures
- Suggest fact kinds based on existing patterns
- Calculate confidence scores

Input: raw_theorems.json (from 01_scrape_proofwiki.py)
Output: parsed_theorems.json
"""

import argparse
import json
import logging
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler('../data/parsing.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)


# Theorem pattern matching dictionary
THEOREM_PATTERNS = {
    "congruence_sas": {
        "keywords": ["side-angle-side", "sas", "two sides", "included angle"],
        "premise_patterns": [
            r"two\s+sides.*equal.*angle.*equal",
            r"two\s+corresponding\s+sides.*included\s+angle",
        ],
        "suggested_premises": ["geo.eqLength", "geo.eqAngle", "geo.eqLength"],
        "suggested_conclusion": "geo.congruence",
        "variable_count": 6,  # Triangle ABC and DEF
        "confidence_boost": 0.2
    },
    "congruence_sss": {
        "keywords": ["side-side-side", "sss", "three sides"],
        "premise_patterns": [
            r"three\s+sides.*equal",
            r"three\s+corresponding\s+sides.*equal",
        ],
        "suggested_premises": ["geo.eqLength", "geo.eqLength", "geo.eqLength"],
        "suggested_conclusion": "geo.congruence",
        "variable_count": 6,
        "confidence_boost": 0.2
    },
    "congruence_asa": {
        "keywords": ["angle-side-angle", "asa", "two angles", "included side"],
        "premise_patterns": [
            r"two\s+angles.*side.*equal",
            r"angle.*side.*angle.*equal",
        ],
        "suggested_premises": ["geo.eqAngle", "geo.eqLength", "geo.eqAngle"],
        "suggested_conclusion": "geo.congruence",
        "variable_count": 6,
        "confidence_boost": 0.2
    },
    "isosceles_base_angles": {
        "keywords": ["isosceles", "base angles", "equal sides"],
        "premise_patterns": [
            r"isosceles.*triangle.*base\s+angles.*equal",
            r"two\s+sides.*equal.*angles.*equal",
        ],
        "suggested_premises": ["geo.eqLength"],
        "suggested_conclusion": "geo.eqAngle",
        "variable_count": 3,  # Triangle ABC
        "confidence_boost": 0.15
    },
    "isosceles_equal_angles": {
        "keywords": ["isosceles", "equal angles", "two angles"],
        "premise_patterns": [
            r"two\s+angles.*equal.*triangle.*isosceles",
            r"base\s+angles.*equal.*sides.*equal",
        ],
        "suggested_premises": ["geo.eqAngle"],
        "suggested_conclusion": "geo.eqLength",
        "variable_count": 3,
        "confidence_boost": 0.15
    },
    "parallel_alternate_angles": {
        "keywords": ["parallel", "alternate angles", "transversal"],
        "premise_patterns": [
            r"parallel.*lines.*alternate.*angles.*equal",
            r"transversal.*parallel.*alternate",
        ],
        "suggested_premises": ["geo.parallel"],
        "suggested_conclusion": "geo.eqAngle",
        "variable_count": 4,
        "confidence_boost": 0.15
    },
    "parallel_corresponding_angles": {
        "keywords": ["parallel", "corresponding angles"],
        "premise_patterns": [
            r"parallel.*corresponding\s+angles.*equal",
        ],
        "suggested_premises": ["geo.parallel"],
        "suggested_conclusion": "geo.eqAngle",
        "variable_count": 4,
        "confidence_boost": 0.15
    },
    "vertical_angles": {
        "keywords": ["vertical angles", "vertically opposite"],
        "premise_patterns": [
            r"vertical.*angles.*equal",
            r"vertically\s+opposite.*angles.*equal",
        ],
        "suggested_premises": [],  # No premises needed (axiom)
        "suggested_conclusion": "geo.eqAngle",
        "variable_count": 4,
        "confidence_boost": 0.2
    },
    "parallelogram_opposite_sides": {
        "keywords": ["parallelogram", "opposite sides"],
        "premise_patterns": [
            r"parallelogram.*opposite\s+sides.*equal",
        ],
        "suggested_premises": ["geo.parallelogram"],
        "suggested_conclusion": "geo.eqLength",
        "variable_count": 4,
        "confidence_boost": 0.15
    },
    "parallelogram_opposite_angles": {
        "keywords": ["parallelogram", "opposite angles"],
        "premise_patterns": [
            r"parallelogram.*opposite\s+angles.*equal",
        ],
        "suggested_premises": ["geo.parallelogram"],
        "suggested_conclusion": "geo.eqAngle",
        "variable_count": 4,
        "confidence_boost": 0.15
    },
    "equilateral_angles": {
        "keywords": ["equilateral", "60 degrees", "three equal sides"],
        "premise_patterns": [
            r"equilateral.*triangle.*angles.*60",
            r"three\s+equal\s+sides.*angles.*equal",
        ],
        "suggested_premises": ["geo.eqLength", "geo.eqLength"],
        "suggested_conclusion": "geo.eqAngle",
        "variable_count": 3,
        "confidence_boost": 0.2
    },
    "midpoint_theorem": {
        "keywords": ["midpoint", "parallel", "half"],
        "premise_patterns": [
            r"midpoint.*triangle.*parallel",
            r"midpoint.*half.*length",
        ],
        "suggested_premises": ["geo.midpoint"],
        "suggested_conclusion": "geo.parallel",
        "variable_count": 4,
        "confidence_boost": 0.1
    },
    "perpendicular": {
        "keywords": ["perpendicular", "right angle", "90 degrees"],
        "premise_patterns": [
            r"perpendicular.*lines.*right\s+angle",
        ],
        "suggested_premises": [],
        "suggested_conclusion": "geo.perpendicular",
        "variable_count": 4,
        "confidence_boost": 0.1
    },
    "rhombus_diagonals": {
        "keywords": ["rhombus", "diagonals", "perpendicular"],
        "premise_patterns": [
            r"rhombus.*diagonals.*perpendicular",
        ],
        "suggested_premises": ["geo.rhombus"],
        "suggested_conclusion": "geo.perpendicular",
        "variable_count": 4,
        "confidence_boost": 0.15
    }
}


class TheoremParser:
    """Parser for analyzing theorem content and extracting structured data."""

    def __init__(self, config: Dict):
        """
        Initialize the theorem parser.

        Args:
            config: Configuration dictionary from config.json
        """
        self.config = config
        self.confidence_high = config['parsing']['confidence_threshold_high']
        self.confidence_medium = config['parsing']['confidence_threshold_medium']
        self.confidence_low = config['parsing']['confidence_threshold_low']
        self.skip_low = config['parsing']['skip_low_confidence']

        logger.info("Theorem parser initialized")

    def parse_theorem(self, theorem: Dict) -> Dict:
        """
        Parse a single theorem and extract structured information.

        Args:
            theorem: Raw theorem data from scraper

        Returns:
            Parsed theorem data with classification and suggestions
        """
        title = theorem['title']
        content = theorem['content'].lower()
        also_known_as = [aka.lower() for aka in theorem.get('also_known_as', [])]

        logger.info(f"Parsing: {title}")

        # Try to match against all patterns
        best_match = None
        best_score = 0.0

        for theorem_type, pattern_data in THEOREM_PATTERNS.items():
            score = self._calculate_match_score(
                title, content, also_known_as, pattern_data
            )

            if score > best_score:
                best_score = score
                best_match = (theorem_type, pattern_data)

        # Build parsed result
        if best_match and best_score > self.confidence_low:
            theorem_type, pattern_data = best_match
            result = self._build_parsed_result(
                theorem, theorem_type, pattern_data, best_score
            )
        else:
            result = self._build_unknown_result(theorem, best_score)

        logger.info(f"  Type: {result['theorem_type']}, Confidence: {result['overall_confidence']:.2f}")
        return result

    def _calculate_match_score(
        self,
        title: str,
        content: str,
        also_known_as: List[str],
        pattern_data: Dict
    ) -> float:
        """
        Calculate how well a theorem matches a pattern.

        Args:
            title: Theorem title (lowercase)
            content: Theorem content (lowercase)
            also_known_as: Alternative names (lowercase)
            pattern_data: Pattern matching data

        Returns:
            Confidence score between 0.0 and 1.0
        """
        score = 0.0

        # Keyword matching (0.3 points)
        keywords_found = 0
        for keyword in pattern_data['keywords']:
            if keyword in title or keyword in content or any(keyword in aka for aka in also_known_as):
                keywords_found += 1

        if keywords_found > 0:
            keyword_score = min(0.3, 0.1 * keywords_found)
            score += keyword_score

        # Premise pattern matching (0.3 points)
        for premise_pattern in pattern_data['premise_patterns']:
            if re.search(premise_pattern, content, re.IGNORECASE):
                score += 0.3
                break

        # Structure completeness (0.2 points)
        has_premises = len(pattern_data['suggested_premises']) > 0
        has_conclusion = pattern_data['suggested_conclusion'] is not None

        if has_premises and has_conclusion:
            score += 0.2
        elif has_conclusion:
            score += 0.1

        # Confidence boost from pattern (up to 0.2 points)
        score += pattern_data.get('confidence_boost', 0.0)

        return min(1.0, score)  # Cap at 1.0

    def _build_parsed_result(
        self,
        theorem: Dict,
        theorem_type: str,
        pattern_data: Dict,
        confidence: float
    ) -> Dict:
        """Build parsed result for a matched theorem."""
        suggested_id = self._generate_rule_id(theorem['title'], theorem_type)

        # Determine if manual review is needed
        needs_review = confidence < self.confidence_high

        # Generate review notes
        notes = []
        if needs_review:
            notes.append("信頼度が高くありません。パターンマッチングの結果を確認してください。")
        if confidence < self.confidence_medium:
            notes.append("低信頼度: 変数の割り当てと論理構造を慎重に確認してください。")

        return {
            'page_id': theorem['page_id'],
            'title': theorem['title'],
            'theorem_type': theorem_type,
            'detected_premises': [
                {'kind': kind, 'confidence': confidence}
                for kind in pattern_data['suggested_premises']
            ],
            'detected_conclusion': {
                'kind': pattern_data['suggested_conclusion'],
                'confidence': confidence
            },
            'variable_count': pattern_data.get('variable_count', 4),
            'suggested_id': suggested_id,
            'overall_confidence': confidence,
            'needs_manual_review': needs_review,
            'notes': notes,
            'source_data': {
                'categories': theorem.get('categories', []),
                'also_known_as': theorem.get('also_known_as', []),
                'related_theorems': theorem.get('related_theorems', []),
                'scraped_at': theorem.get('scraped_at', '')
            }
        }

    def _build_unknown_result(self, theorem: Dict, confidence: float) -> Dict:
        """Build result for theorems that don't match any pattern."""
        return {
            'page_id': theorem['page_id'],
            'title': theorem['title'],
            'theorem_type': 'unknown',
            'detected_premises': [],
            'detected_conclusion': {'kind': None, 'confidence': 0.0},
            'variable_count': 0,
            'suggested_id': 'geo.unknown',
            'overall_confidence': confidence,
            'needs_manual_review': True,
            'notes': [
                "パターンマッチングに失敗しました。手動で分類してください。",
                "定理の内容を確認し、適切なfact kindを割り当ててください。"
            ],
            'source_data': {
                'categories': theorem.get('categories', []),
                'also_known_as': theorem.get('also_known_as', []),
                'related_theorems': theorem.get('related_theorems', []),
                'scraped_at': theorem.get('scraped_at', '')
            }
        }

    def _generate_rule_id(self, title: str, theorem_type: str) -> str:
        """
        Generate a suggested rule ID from theorem title and type.

        Args:
            title: Theorem title
            theorem_type: Classified theorem type

        Returns:
            Suggested rule ID (e.g., "geo.sasCongruence")
        """
        # Extract meaningful words from title
        words = re.findall(r'\b[a-zA-Z]+\b', title.lower())

        # Remove common words
        stop_words = {'the', 'a', 'an', 'of', 'in', 'on', 'for', 'and', 'or', 'theorem'}
        meaningful_words = [w for w in words if w not in stop_words]

        if meaningful_words:
            # Use first few words, camelCase
            name_parts = meaningful_words[:3]
            camel_name = ''.join(word.capitalize() for word in name_parts)
            return f"geo.{camel_name[0].lower()}{camel_name[1:]}"
        else:
            # Fallback to theorem type
            return f"geo.{theorem_type}"

    def parse_all(self, raw_theorems: List[Dict]) -> List[Dict]:
        """
        Parse all theorems from raw data.

        Args:
            raw_theorems: List of raw theorem data from scraper

        Returns:
            List of parsed theorem data
        """
        logger.info(f"Parsing {len(raw_theorems)} theorems")

        parsed = []
        skipped = 0

        for i, theorem in enumerate(raw_theorems, 1):
            logger.info(f"[{i}/{len(raw_theorems)}] Processing")

            parsed_theorem = self.parse_theorem(theorem)

            # Skip low confidence if configured
            if self.skip_low and parsed_theorem['overall_confidence'] < self.confidence_low:
                logger.info(f"  Skipping due to low confidence")
                skipped += 1
                continue

            parsed.append(parsed_theorem)

        logger.info(f"\nParsing complete:")
        logger.info(f"  Total processed: {len(raw_theorems)}")
        logger.info(f"  Successfully parsed: {len(parsed)}")
        logger.info(f"  Skipped (low confidence): {skipped}")

        return parsed


def main():
    """Main entry point for the parser."""
    parser = argparse.ArgumentParser(
        description='Parse scraped theorems and extract structured data'
    )
    parser.add_argument(
        '--input',
        help='Input file path (default: from config)'
    )
    parser.add_argument(
        '--output',
        help='Output file path (default: from config)'
    )
    parser.add_argument(
        '--config',
        default='config.json',
        help='Path to configuration file (default: config.json)'
    )
    parser.add_argument(
        '--no-skip-low',
        action='store_true',
        help='Do not skip low confidence theorems'
    )

    args = parser.parse_args()

    # Load configuration
    config_path = Path(__file__).parent / args.config
    try:
        with open(config_path, 'r', encoding='utf-8') as f:
            config = json.load(f)
    except FileNotFoundError:
        logger.error(f"Configuration file not found: {config_path}")
        sys.exit(1)
    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON in configuration file: {e}")
        sys.exit(1)

    # Override config if needed
    if args.no_skip_low:
        config['parsing']['skip_low_confidence'] = False

    # Load input data
    input_path = args.input or Path(__file__).parent / config['output']['raw_theorems']
    try:
        with open(input_path, 'r', encoding='utf-8') as f:
            raw_theorems = json.load(f)
        logger.info(f"Loaded {len(raw_theorems)} theorems from {input_path}")
    except FileNotFoundError:
        logger.error(f"Input file not found: {input_path}")
        logger.error("Please run 01_scrape_proofwiki.py first")
        sys.exit(1)
    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON in input file: {e}")
        sys.exit(1)

    # Parse theorems
    theorem_parser = TheoremParser(config)
    parsed_theorems = theorem_parser.parse_all(raw_theorems)

    # Save results
    output_path = args.output or Path(__file__).parent / config['output']['parsed_theorems']
    try:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(parsed_theorems, f, indent=2, ensure_ascii=False)
        logger.info(f"\nSuccessfully saved {len(parsed_theorems)} parsed theorems to {output_path}")
    except Exception as e:
        logger.error(f"Failed to save results: {e}")
        sys.exit(1)

    # Print summary statistics
    logger.info("\n" + "="*60)
    logger.info("PARSING SUMMARY")
    logger.info("="*60)

    type_counts = {}
    confidence_levels = {'high': 0, 'medium': 0, 'low': 0}

    for theorem in parsed_theorems:
        # Count by type
        ttype = theorem['theorem_type']
        type_counts[ttype] = type_counts.get(ttype, 0) + 1

        # Count by confidence level
        conf = theorem['overall_confidence']
        if conf >= config['parsing']['confidence_threshold_high']:
            confidence_levels['high'] += 1
        elif conf >= config['parsing']['confidence_threshold_medium']:
            confidence_levels['medium'] += 1
        else:
            confidence_levels['low'] += 1

    logger.info(f"\nTheorem types:")
    for ttype, count in sorted(type_counts.items()):
        logger.info(f"  {ttype}: {count}")

    logger.info(f"\nConfidence levels:")
    logger.info(f"  High (>= {config['parsing']['confidence_threshold_high']}): {confidence_levels['high']}")
    logger.info(f"  Medium (>= {config['parsing']['confidence_threshold_medium']}): {confidence_levels['medium']}")
    logger.info(f"  Low (< {config['parsing']['confidence_threshold_medium']}): {confidence_levels['low']}")

    logger.info("="*60)


if __name__ == '__main__':
    main()
