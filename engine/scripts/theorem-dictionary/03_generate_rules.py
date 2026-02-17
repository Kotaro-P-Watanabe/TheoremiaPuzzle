#!/usr/bin/env python3
"""
Rule JSON Generator for Theorem Dictionary Construction

This script generates Theoremia rule JSON files from parsed theorem data.
It creates rule files following the existing format with metadata and review flags.

Input: parsed_theorems.json (from 02_parse_theorems.py)
Output: generated_rules/*.json
"""

import argparse
import json
import logging
import sys
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler('../data/generation.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)


class RuleGenerator:
    """Generator for creating Theoremia rule JSON files."""

    def __init__(self, config: Dict):
        """
        Initialize the rule generator.

        Args:
            config: Configuration dictionary from config.json
        """
        self.config = config
        self.confidence_high = config['parsing']['confidence_threshold_high']
        self.confidence_medium = config['parsing']['confidence_threshold_medium']
        self.default_vars = config['parsing']['default_variable_names']
        self.output_dir = Path(__file__).parent / config['output']['generated_rules_dir']

        # Create output directory
        self.output_dir.mkdir(parents=True, exist_ok=True)

        logger.info("Rule generator initialized")
        logger.info(f"Output directory: {self.output_dir}")

    def generate_rule(self, parsed_theorem: Dict) -> Optional[Dict]:
        """
        Generate a rule JSON from parsed theorem data.

        Args:
            parsed_theorem: Parsed theorem data from 02_parse_theorems.py

        Returns:
            Rule JSON dictionary, or None if generation failed
        """
        title = parsed_theorem['title']
        theorem_type = parsed_theorem['theorem_type']
        confidence = parsed_theorem['overall_confidence']

        logger.info(f"Generating rule: {title}")

        # Skip unknown types with very low confidence
        if theorem_type == 'unknown' and confidence < self.confidence_medium:
            logger.info(f"  Skipping: unknown type with low confidence")
            return None

        # Build rule structure
        rule_id = parsed_theorem['suggested_id']
        premises = self._generate_premises(parsed_theorem)
        conclusions = self._generate_conclusions(parsed_theorem)
        translations = self._generate_translations(parsed_theorem)
        metadata = self._generate_metadata(parsed_theorem)

        rule = {
            'id': rule_id,
            'premises': premises,
            'conclusions': conclusions,
            'ja': translations,
            '_metadata': metadata
        }

        logger.info(f"  ID: {rule_id}")
        logger.info(f"  Premises: {len(premises)}, Conclusions: {len(conclusions)}")

        return rule

    def _generate_premises(self, parsed_theorem: Dict) -> List[Dict]:
        """Generate premise facts from parsed data."""
        premises = []
        detected = parsed_theorem.get('detected_premises', [])
        var_count = parsed_theorem.get('variable_count', 4)

        for i, premise in enumerate(detected):
            kind = premise['kind']
            args = self._assign_variables(kind, var_count, i)

            premises.append({
                'kind': kind,
                'args': args
            })

        return premises

    def _generate_conclusions(self, parsed_theorem: Dict) -> List[Dict]:
        """Generate conclusion facts from parsed data."""
        detected = parsed_theorem.get('detected_conclusion', {})
        kind = detected.get('kind')

        if not kind:
            return []

        var_count = parsed_theorem.get('variable_count', 4)
        args = self._assign_variables(kind, var_count, 0, is_conclusion=True)

        return [{
            'kind': kind,
            'args': args
        }]

    def _assign_variables(
        self,
        fact_kind: str,
        total_vars: int,
        premise_index: int = 0,
        is_conclusion: bool = False
    ) -> List[str]:
        """
        Assign variable names to a fact based on its kind.

        This is a heuristic approach and will need manual review.

        Args:
            fact_kind: The kind of fact (e.g., "geo.eqLength")
            total_vars: Total number of variables available
            premise_index: Index of this premise (for variety)
            is_conclusion: Whether this is a conclusion fact

        Returns:
            List of variable names (e.g., ["$A", "$B", "$C", "$D"])
        """
        # Extract the type from fact kind
        fact_type = fact_kind.split('.')[-1]

        # Default variable assignments based on fact type
        if fact_type == 'eqLength':
            # Line segment equality: AB = CD
            offset = premise_index * 2
            return [
                self.default_vars[offset % total_vars],
                self.default_vars[(offset + 1) % total_vars],
                self.default_vars[(offset + 2) % total_vars],
                self.default_vars[(offset + 3) % total_vars]
            ]

        elif fact_type == 'eqAngle':
            # Angle equality: ∠ABC = ∠DEF
            if is_conclusion and total_vars == 6:
                # For congruence conclusions, use all 6 vertices
                return self.default_vars[:6]
            else:
                offset = premise_index * 3
                return [
                    self.default_vars[offset % total_vars],
                    self.default_vars[(offset + 1) % total_vars],
                    self.default_vars[(offset + 2) % total_vars],
                    self.default_vars[(offset + 3) % total_vars],
                    self.default_vars[(offset + 4) % total_vars],
                    self.default_vars[(offset + 5) % total_vars]
                ]

        elif fact_type == 'congruence':
            # Triangle congruence: △ABC ≡ △DEF
            return self.default_vars[:6]

        elif fact_type == 'parallel':
            # Parallel lines: AB ∥ CD
            return self.default_vars[:4]

        elif fact_type == 'perpendicular':
            # Perpendicular lines: AB ⊥ CD
            return self.default_vars[:4]

        elif fact_type == 'parallelogram':
            # Parallelogram: ABCD
            return self.default_vars[:4]

        elif fact_type == 'rhombus':
            # Rhombus: ABCD
            return self.default_vars[:4]

        elif fact_type == 'midpoint':
            # Midpoint: M = mid(AB)
            return [self.default_vars[0], self.default_vars[1], self.default_vars[2]]

        else:
            # Generic fallback
            return self.default_vars[:min(4, total_vars)]

    def _generate_translations(self, parsed_theorem: Dict) -> Dict:
        """Generate Japanese translation templates."""
        title = parsed_theorem['title']
        confidence = parsed_theorem['overall_confidence']
        theorem_type = parsed_theorem['theorem_type']

        # Determine if review marker is needed
        review_marker = " [REVIEW NEEDED]" if confidence < self.confidence_high else ""

        # Generate short description from title
        short = self._extract_short_description(title, theorem_type) + review_marker

        # Generate long description from title and type
        long = self._extract_long_description(title, theorem_type) + review_marker

        return {
            'short': short,
            'long': long
        }

    def _extract_short_description(self, title: str, theorem_type: str) -> str:
        """Extract or generate short Japanese description."""
        # Map common theorem types to Japanese short descriptions
        type_to_short = {
            'congruence_sas': '2辺夾角相等の合同条件(SAS)',
            'congruence_sss': '3辺相等の合同条件(SSS)',
            'congruence_asa': '2角夾辺相等の合同条件(ASA)',
            'isosceles_base_angles': '二等辺三角形の底角',
            'isosceles_equal_angles': '二等辺三角形の性質',
            'parallel_alternate_angles': '平行線の錯角',
            'parallel_corresponding_angles': '平行線の同位角',
            'vertical_angles': '対頂角',
            'parallelogram_opposite_sides': '平行四辺形の対辺',
            'parallelogram_opposite_angles': '平行四辺形の対角',
            'equilateral_angles': '正三角形の角',
            'midpoint_theorem': '中点連結定理',
            'rhombus_diagonals': 'ひし形の対角線',
        }

        return type_to_short.get(theorem_type, title[:30])

    def _extract_long_description(self, title: str, theorem_type: str) -> str:
        """Extract or generate long Japanese description."""
        # Map common theorem types to Japanese long descriptions
        type_to_long = {
            'congruence_sas': '2つの対応する辺とその間の角がそれぞれ等しいなら、その三角形は合同である。',
            'congruence_sss': '3つの対応する辺がそれぞれ等しいなら、その三角形は合同である。',
            'congruence_asa': '2つの対応する角とその間の辺がそれぞれ等しいなら、その三角形は合同である。',
            'isosceles_base_angles': '二等辺三角形の底角は等しい。',
            'isosceles_equal_angles': '2つの角が等しい三角形は二等辺三角形である。',
            'parallel_alternate_angles': '平行線の錯角は等しい。',
            'parallel_corresponding_angles': '平行線の同位角は等しい。',
            'vertical_angles': '対頂角は等しい。',
            'parallelogram_opposite_sides': '平行四辺形の対辺は等しい。',
            'parallelogram_opposite_angles': '平行四辺形の対角は等しい。',
            'equilateral_angles': '正三角形の各角は60度である。',
            'midpoint_theorem': '三角形の2辺の中点を結ぶ線分は、第3の辺に平行でその長さの半分である。',
            'rhombus_diagonals': 'ひし形の対角線は互いに垂直に交わる。',
        }

        return type_to_long.get(theorem_type, f"{title}の定理。")

    def _generate_metadata(self, parsed_theorem: Dict) -> Dict:
        """Generate metadata for the rule."""
        confidence = parsed_theorem['overall_confidence']
        needs_review = parsed_theorem['needs_manual_review']

        # Get source URL if available
        page_id = parsed_theorem.get('page_id')
        source_url = f"https://proofwiki.org/wiki/?curid={page_id}" if page_id else ""

        # Collect review notes
        review_notes = list(parsed_theorem.get('notes', []))

        if needs_review:
            review_notes.extend([
                "変数の割り当てを確認してください",
                "前提条件と結論の論理関係を検証してください"
            ])

        if confidence < self.confidence_medium:
            review_notes.append("低信頼度: 完全な手動レビューが必要です")

        return {
            'source': 'ProofWiki',
            'source_url': source_url,
            'license': self.config['metadata']['default_license'],
            'auto_generated': True,
            'confidence': round(confidence, 2),
            'generated_at': datetime.utcnow().isoformat() + 'Z',
            'needs_review': needs_review,
            'review_notes': review_notes
        }

    def generate_all(self, parsed_theorems: List[Dict], dry_run: bool = False) -> List[str]:
        """
        Generate rule JSON files for all parsed theorems.

        Args:
            parsed_theorems: List of parsed theorem data
            dry_run: If True, don't write files, just show what would be generated

        Returns:
            List of generated file paths
        """
        logger.info(f"Generating rules for {len(parsed_theorems)} theorems")
        if dry_run:
            logger.info("DRY RUN MODE - no files will be written")

        generated_files = []
        skipped = 0

        for i, parsed in enumerate(parsed_theorems, 1):
            logger.info(f"[{i}/{len(parsed_theorems)}] Processing")

            rule = self.generate_rule(parsed)

            if not rule:
                skipped += 1
                continue

            # Generate filename from rule ID
            rule_id = rule['id']
            filename = rule_id.replace('geo.', '') + '.json'
            filepath = self.output_dir / filename

            if not dry_run:
                # Write to file
                try:
                    with open(filepath, 'w', encoding='utf-8') as f:
                        json.dump(rule, f, indent=2, ensure_ascii=False)
                    logger.info(f"  Written to: {filepath}")
                    generated_files.append(str(filepath))
                except Exception as e:
                    logger.error(f"  Failed to write file: {e}")
            else:
                logger.info(f"  Would write to: {filepath}")
                generated_files.append(str(filepath))

        logger.info(f"\nGeneration complete:")
        logger.info(f"  Total processed: {len(parsed_theorems)}")
        logger.info(f"  Rules generated: {len(generated_files)}")
        logger.info(f"  Skipped: {skipped}")

        return generated_files


def main():
    """Main entry point for the rule generator."""
    parser = argparse.ArgumentParser(
        description='Generate Theoremia rule JSON files from parsed theorems'
    )
    parser.add_argument(
        '--input',
        help='Input file path (default: from config)'
    )
    parser.add_argument(
        '--output-dir',
        help='Output directory path (default: from config)'
    )
    parser.add_argument(
        '--config',
        default='config.json',
        help='Path to configuration file (default: config.json)'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Dry run: show what would be generated without writing files'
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

    # Override output dir if specified
    if args.output_dir:
        config['output']['generated_rules_dir'] = args.output_dir

    # Load input data
    input_path = args.input or Path(__file__).parent / config['output']['parsed_theorems']
    try:
        with open(input_path, 'r', encoding='utf-8') as f:
            parsed_theorems = json.load(f)
        logger.info(f"Loaded {len(parsed_theorems)} parsed theorems from {input_path}")
    except FileNotFoundError:
        logger.error(f"Input file not found: {input_path}")
        logger.error("Please run 02_parse_theorems.py first")
        sys.exit(1)
    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON in input file: {e}")
        sys.exit(1)

    # Generate rules
    generator = RuleGenerator(config)
    generated_files = generator.generate_all(parsed_theorems, dry_run=args.dry_run)

    # Print summary
    logger.info("\n" + "="*60)
    logger.info("GENERATION SUMMARY")
    logger.info("="*60)
    logger.info(f"Total files generated: {len(generated_files)}")

    if not args.dry_run:
        logger.info(f"\nGenerated files are in: {generator.output_dir}")
        logger.info("\nNext steps:")
        logger.info("1. Review each generated JSON file")
        logger.info("2. Check variable assignments and logic")
        logger.info("3. Remove [REVIEW NEEDED] markers when satisfied")
        logger.info("4. Run 04_generate_translations.py to create translation templates")

    logger.info("="*60)


if __name__ == '__main__':
    main()
