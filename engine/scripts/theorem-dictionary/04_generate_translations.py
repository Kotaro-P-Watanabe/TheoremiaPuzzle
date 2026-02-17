#!/usr/bin/env python3
"""
Translation Template Generator for Theorem Dictionary Construction

This script extracts new fact kinds from generated rules and creates
Japanese translation templates for integration with existing translations.

Input: generated_rules/*.json
Output: generated_translations/new_fact_kinds.json
"""

import argparse
import json
import logging
import sys
from pathlib import Path
from typing import Dict, List, Set


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler('../data/translation.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)


# Default translation templates for common fact kinds
DEFAULT_TEMPLATES = {
    'eqLength': {
        'short': '$A$B=$C$D',
        'long': '線分$A$Bと線分$C$Dの長さが等しい。'
    },
    'eqAngle': {
        'short': '∠$A$B$C=∠$D$E$F',
        'long': '角$A$B$Cと角$D$E$Fの大きさは等しい。'
    },
    'congruence': {
        'short': '△$A$B$C≡△$D$E$F',
        'long': '三角形$A$B$Cと三角形$D$E$Fが合同。'
    },
    'parallel': {
        'short': '$A$B∥$C$D',
        'long': '線分$A$Bと線分$C$Dが平行。'
    },
    'perpendicular': {
        'short': '$A$B⊥$C$D',
        'long': '線分$A$Bと線分$C$Dが垂直。'
    },
    'parallelogram': {
        'short': '平行四辺形$A$B$C$D',
        'long': '四角形$A$B$C$Dは平行四辺形である。'
    },
    'rhombus': {
        'short': 'ひし形$A$B$C$D',
        'long': '四角形$A$B$C$Dはひし形である。'
    },
    'rectangle': {
        'short': '長方形$A$B$C$D',
        'long': '四角形$A$B$C$Dは長方形である。'
    },
    'square': {
        'short': '正方形$A$B$C$D',
        'long': '四角形$A$B$C$Dは正方形である。'
    },
    'midpoint': {
        'short': '$M=mid($A$B)',
        'long': '点$Mは線分$A$Bの中点である。'
    },
    'collinear': {
        'short': '$A,$B,$Cは共線',
        'long': '点$A、点$B、点$Cは一直線上にある。'
    },
    'isosceles': {
        'short': '二等辺三角形$A$B$C',
        'long': '三角形$A$B$Cは二等辺三角形である。'
    },
    'equilateral': {
        'short': '正三角形$A$B$C',
        'long': '三角形$A$B$Cは正三角形である。'
    },
    'rightAngle': {
        'short': '∠$A$B$C=90°',
        'long': '角$A$B$Cは直角である。'
    },
    'circle': {
        'short': '円$O($A)',
        'long': '点$Oを中心とし、点$Aを通る円。'
    },
    'onCircle': {
        'short': '$A∈円$O',
        'long': '点$Aは円$O上にある。'
    },
    'eqArea': {
        'short': 'S($A$B$C)=S($D$E$F)',
        'long': '三角形$A$B$Cと三角形$D$E$Fの面積が等しい。'
    },
    'similar': {
        'short': '△$A$B$C∽△$D$E$F',
        'long': '三角形$A$B$Cと三角形$D$E$Fが相似。'
    }
}


class TranslationGenerator:
    """Generator for creating translation templates for new fact kinds."""

    def __init__(self, config: Dict):
        """
        Initialize the translation generator.

        Args:
            config: Configuration dictionary from config.json
        """
        self.config = config
        self.rules_dir = Path(__file__).parent / config['output']['generated_rules_dir']
        self.output_dir = Path(__file__).parent / config['output']['generated_translations_dir']
        self.existing_translations_path = Path(__file__).parent / config['existing_rules']['translations_file']

        # Create output directory
        self.output_dir.mkdir(parents=True, exist_ok=True)

        # Load existing translations
        self.existing_kinds = self._load_existing_translations()

        logger.info("Translation generator initialized")
        logger.info(f"Rules directory: {self.rules_dir}")
        logger.info(f"Output directory: {self.output_dir}")
        logger.info(f"Existing fact kinds: {len(self.existing_kinds)}")

    def _load_existing_translations(self) -> Set[str]:
        """Load existing fact kinds from the translation file."""
        try:
            with open(self.existing_translations_path, 'r', encoding='utf-8') as f:
                translations = json.load(f)
            kinds = set(translations.keys())
            logger.info(f"Loaded {len(kinds)} existing fact kinds")
            return kinds
        except FileNotFoundError:
            logger.warning(f"Existing translations file not found: {self.existing_translations_path}")
            return set()
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON in translations file: {e}")
            return set()

    def extract_fact_kinds(self, rule: Dict) -> Set[str]:
        """
        Extract all fact kinds used in a rule.

        Args:
            rule: Rule JSON dictionary

        Returns:
            Set of fact kinds (without 'geo.' prefix)
        """
        kinds = set()

        # Extract from premises
        for premise in rule.get('premises', []):
            kind = premise.get('kind', '')
            if kind.startswith('geo.'):
                kinds.add(kind.replace('geo.', ''))

        # Extract from conclusions
        for conclusion in rule.get('conclusions', []):
            kind = conclusion.get('kind', '')
            if kind.startswith('geo.'):
                kinds.add(kind.replace('geo.', ''))

        return kinds

    def generate_translation_template(self, fact_kind: str) -> Dict:
        """
        Generate a translation template for a fact kind.

        Args:
            fact_kind: Fact kind name (without 'geo.' prefix)

        Returns:
            Dictionary with 'short' and 'long' translation templates
        """
        # Check if we have a default template
        if fact_kind in DEFAULT_TEMPLATES:
            return DEFAULT_TEMPLATES[fact_kind].copy()

        # Try to infer from similar existing kinds
        if fact_kind.startswith('eq'):
            # Equality facts
            if 'Area' in fact_kind:
                return {
                    'short': f'${fact_kind}($A$B)=${fact_kind}($C$D) [TODO]',
                    'long': f'{fact_kind}が等しい。 [REVIEW NEEDED]'
                }
            else:
                return {
                    'short': f'${fact_kind}($A)=${fact_kind}($B) [TODO]',
                    'long': f'{fact_kind}が等しい。 [REVIEW NEEDED]'
                }

        # Negation facts
        elif fact_kind.startswith('not.'):
            base_kind = fact_kind.replace('not.', '')
            if base_kind in DEFAULT_TEMPLATES:
                base_template = DEFAULT_TEMPLATES[base_kind]
                return {
                    'short': base_template['short'].replace('=', '≠').replace('∥', '∦').replace('⊥', '⊥̸'),
                    'long': base_template['long'].replace('である', 'でない').replace('等しい', '等しくない')
                }

        # Shape facts
        elif fact_kind in ['triangle', 'quadrilateral', 'pentagon', 'hexagon']:
            shape_names = {
                'triangle': '三角形',
                'quadrilateral': '四角形',
                'pentagon': '五角形',
                'hexagon': '六角形'
            }
            shape_name = shape_names.get(fact_kind, fact_kind)
            return {
                'short': f'{shape_name}$A$B$C... [TODO]',
                'long': f'{shape_name}が与えられている。 [REVIEW NEEDED]'
            }

        # Generic fallback
        return {
            'short': f'{fact_kind}($*A) [TODO]',
            'long': f'{fact_kind}の性質が成り立つ。 [REVIEW NEEDED]'
        }

    def generate_all(self) -> Dict[str, Dict]:
        """
        Generate translation templates for all new fact kinds in generated rules.

        Returns:
            Dictionary mapping fact kinds to translation templates
        """
        logger.info("Extracting fact kinds from generated rules")

        # Collect all fact kinds from generated rules
        all_kinds = set()
        rule_files = list(self.rules_dir.glob('*.json'))

        for rule_file in rule_files:
            try:
                with open(rule_file, 'r', encoding='utf-8') as f:
                    rule = json.load(f)

                kinds = self.extract_fact_kinds(rule)
                all_kinds.update(kinds)

                logger.info(f"  {rule_file.name}: {len(kinds)} fact kinds")
            except Exception as e:
                logger.error(f"  Failed to process {rule_file.name}: {e}")

        logger.info(f"\nTotal unique fact kinds found: {len(all_kinds)}")

        # Filter to new kinds (not in existing translations)
        new_kinds = all_kinds - self.existing_kinds
        logger.info(f"New fact kinds (not in existing translations): {len(new_kinds)}")

        if not new_kinds:
            logger.info("No new fact kinds to translate")
            return {}

        # Generate templates for new kinds
        translations = {}
        for kind in sorted(new_kinds):
            logger.info(f"  Generating template for: {kind}")
            translations[kind] = self.generate_translation_template(kind)

        return translations

    def save_translations(self, translations: Dict[str, Dict]):
        """
        Save generated translation templates to file.

        Args:
            translations: Dictionary of fact kind translations
        """
        output_path = self.output_dir / 'new_fact_kinds.json'

        try:
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(translations, f, indent=2, ensure_ascii=False)

            logger.info(f"\nSuccessfully saved {len(translations)} translation templates to {output_path}")
        except Exception as e:
            logger.error(f"Failed to save translations: {e}")
            raise


def main():
    """Main entry point for the translation generator."""
    parser = argparse.ArgumentParser(
        description='Generate translation templates for new fact kinds'
    )
    parser.add_argument(
        '--config',
        default='config.json',
        help='Path to configuration file (default: config.json)'
    )
    parser.add_argument(
        '--rules-dir',
        help='Override rules directory path'
    )
    parser.add_argument(
        '--output',
        help='Override output file path'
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

    # Override paths if specified
    if args.rules_dir:
        config['output']['generated_rules_dir'] = args.rules_dir

    # Generate translations
    generator = TranslationGenerator(config)
    translations = generator.generate_all()

    if translations:
        # Save to file
        if args.output:
            output_path = Path(args.output)
        else:
            output_path = generator.output_dir / 'new_fact_kinds.json'

        generator.save_translations(translations)

        # Print summary
        logger.info("\n" + "="*60)
        logger.info("TRANSLATION GENERATION SUMMARY")
        logger.info("="*60)
        logger.info(f"New fact kinds: {len(translations)}")
        logger.info("\nGenerated translations:")
        for kind, trans in sorted(translations.items()):
            logger.info(f"  {kind}:")
            logger.info(f"    short: {trans['short']}")
            logger.info(f"    long: {trans['long']}")

        logger.info("\nNext steps:")
        logger.info(f"1. Review translations in: {output_path}")
        logger.info("2. Edit templates marked with [TODO] or [REVIEW NEEDED]")
        logger.info(f"3. Manually merge into: {generator.existing_translations_path}")
        logger.info("4. Remove review markers when satisfied")
        logger.info("="*60)
    else:
        logger.info("\n" + "="*60)
        logger.info("No new translations needed - all fact kinds already exist")
        logger.info("="*60)


if __name__ == '__main__':
    main()
