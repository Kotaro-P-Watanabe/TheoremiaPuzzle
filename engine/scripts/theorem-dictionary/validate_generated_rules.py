#!/usr/bin/env python3
"""
Validation Script for Generated Rules

This script validates generated rule JSON files to ensure they:
- Follow the correct schema
- Have valid fact kinds
- Use consistent variable naming
- Don't duplicate existing rules
"""

import argparse
import json
import logging
import sys
from pathlib import Path
from typing import Dict, List, Set, Tuple


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s'
)
logger = logging.getLogger(__name__)


class RuleValidator:
    """Validator for checking rule JSON files."""

    def __init__(self, config: Dict):
        """Initialize the validator with configuration."""
        self.config = config
        self.errors = []
        self.warnings = []
        self.existing_rule_ids = self._load_existing_rule_ids()

    def _load_existing_rule_ids(self) -> Set[str]:
        """Load IDs of existing rules to check for duplicates."""
        existing_rules_dir = Path(__file__).parent / self.config['existing_rules']['rules_directory']
        rule_ids = set()

        try:
            for rule_file in existing_rules_dir.glob('*.json'):
                if rule_file.name == 'template.json':
                    continue
                with open(rule_file, 'r', encoding='utf-8') as f:
                    rule = json.load(f)
                    rule_ids.add(rule.get('id', ''))

            logger.info(f"Loaded {len(rule_ids)} existing rule IDs")
            return rule_ids
        except Exception as e:
            logger.warning(f"Failed to load existing rules: {e}")
            return set()

    def validate_rule(self, rule: Dict, filename: str) -> Tuple[List[str], List[str]]:
        """
        Validate a single rule.

        Args:
            rule: Rule JSON dictionary
            filename: Name of the rule file

        Returns:
            Tuple of (errors, warnings) lists
        """
        errors = []
        warnings = []

        # Check required fields
        if 'id' not in rule:
            errors.append("Missing 'id' field")
        else:
            rule_id = rule['id']

            # Check ID format
            if not rule_id.startswith('geo.'):
                errors.append(f"Rule ID '{rule_id}' should start with 'geo.'")

            # Check for duplicates
            if rule_id in self.existing_rule_ids:
                errors.append(f"Rule ID '{rule_id}' already exists in existing rules")

        if 'premises' not in rule:
            errors.append("Missing 'premises' field")
        elif not isinstance(rule['premises'], list):
            errors.append("'premises' must be a list")

        if 'conclusions' not in rule:
            errors.append("Missing 'conclusions' field")
        elif not isinstance(rule['conclusions'], list):
            errors.append("'conclusions' must be a list")
        elif len(rule['conclusions']) == 0:
            warnings.append("No conclusions defined")

        if 'ja' not in rule:
            errors.append("Missing 'ja' (Japanese translations) field")
        else:
            ja = rule['ja']
            if 'short' not in ja:
                errors.append("Missing 'ja.short' field")
            elif '[TODO]' in ja['short']:
                warnings.append("'ja.short' contains [TODO] marker")

            if 'long' not in ja:
                errors.append("Missing 'ja.long' field")
            elif '[TODO]' in ja['long']:
                warnings.append("'ja.long' contains [TODO] marker")

            if '[REVIEW NEEDED]' in str(ja):
                warnings.append("Japanese translations need review")

        # Validate premises
        if 'premises' in rule and isinstance(rule['premises'], list):
            for i, premise in enumerate(rule['premises']):
                if 'kind' not in premise:
                    errors.append(f"Premise {i} missing 'kind' field")
                elif not premise['kind'].startswith('geo.'):
                    warnings.append(f"Premise {i} kind '{premise['kind']}' should start with 'geo.'")

                if 'args' not in premise:
                    errors.append(f"Premise {i} missing 'args' field")
                elif not isinstance(premise['args'], list):
                    errors.append(f"Premise {i} 'args' must be a list")
                else:
                    # Check variable names
                    for arg in premise['args']:
                        if not isinstance(arg, str):
                            errors.append(f"Premise {i} arg must be string, got {type(arg)}")
                        elif not arg.startswith('$'):
                            warnings.append(f"Premise {i} arg '{arg}' should start with '$'")

        # Validate conclusions
        if 'conclusions' in rule and isinstance(rule['conclusions'], list):
            for i, conclusion in enumerate(rule['conclusions']):
                if 'kind' not in conclusion:
                    errors.append(f"Conclusion {i} missing 'kind' field")
                elif not conclusion['kind'].startswith('geo.'):
                    warnings.append(f"Conclusion {i} kind '{conclusion['kind']}' should start with 'geo.'")

                if 'args' not in conclusion:
                    errors.append(f"Conclusion {i} missing 'args' field")
                elif not isinstance(conclusion['args'], list):
                    errors.append(f"Conclusion {i} 'args' must be a list")

        # Check metadata
        if '_metadata' in rule:
            metadata = rule['_metadata']

            if metadata.get('needs_review', False):
                warnings.append("Rule marked as needs_review in metadata")

            if 'confidence' in metadata:
                conf = metadata['confidence']
                if not isinstance(conf, (int, float)):
                    errors.append("Metadata 'confidence' must be a number")
                elif conf < 0.5:
                    warnings.append(f"Low confidence score: {conf}")

            if 'review_notes' in metadata and metadata['review_notes']:
                warnings.append(f"Has {len(metadata['review_notes'])} review notes")

        return errors, warnings

    def validate_directory(self, rules_dir: Path) -> Dict:
        """
        Validate all rules in a directory.

        Args:
            rules_dir: Path to directory containing rule JSON files

        Returns:
            Summary dictionary with validation results
        """
        logger.info(f"Validating rules in: {rules_dir}")

        results = {
            'total_files': 0,
            'valid_files': 0,
            'files_with_errors': 0,
            'files_with_warnings': 0,
            'details': []
        }

        rule_files = list(rules_dir.glob('*.json'))

        for rule_file in rule_files:
            results['total_files'] += 1

            try:
                with open(rule_file, 'r', encoding='utf-8') as f:
                    rule = json.load(f)

                errors, warnings = self.validate_rule(rule, rule_file.name)

                file_result = {
                    'filename': rule_file.name,
                    'rule_id': rule.get('id', 'UNKNOWN'),
                    'errors': errors,
                    'warnings': warnings,
                    'status': 'valid' if not errors else 'invalid'
                }

                results['details'].append(file_result)

                if errors:
                    results['files_with_errors'] += 1
                    logger.error(f"❌ {rule_file.name}: {len(errors)} error(s)")
                    for error in errors:
                        logger.error(f"   - {error}")
                elif warnings:
                    results['files_with_warnings'] += 1
                    logger.warning(f"⚠️  {rule_file.name}: {len(warnings)} warning(s)")
                    for warning in warnings:
                        logger.warning(f"   - {warning}")
                else:
                    results['valid_files'] += 1
                    logger.info(f"✅ {rule_file.name}: Valid")

            except json.JSONDecodeError as e:
                results['files_with_errors'] += 1
                logger.error(f"❌ {rule_file.name}: Invalid JSON - {e}")
                results['details'].append({
                    'filename': rule_file.name,
                    'rule_id': 'UNKNOWN',
                    'errors': [f"Invalid JSON: {e}"],
                    'warnings': [],
                    'status': 'invalid'
                })
            except Exception as e:
                results['files_with_errors'] += 1
                logger.error(f"❌ {rule_file.name}: Unexpected error - {e}")
                results['details'].append({
                    'filename': rule_file.name,
                    'rule_id': 'UNKNOWN',
                    'errors': [f"Unexpected error: {e}"],
                    'warnings': [],
                    'status': 'invalid'
                })

        return results


def main():
    """Main entry point for the validator."""
    parser = argparse.ArgumentParser(
        description='Validate generated rule JSON files'
    )
    parser.add_argument(
        'rules_dir',
        nargs='?',
        help='Directory containing rule JSON files to validate'
    )
    parser.add_argument(
        '--config',
        default='config.json',
        help='Path to configuration file (default: config.json)'
    )
    parser.add_argument(
        '--verbose',
        action='store_true',
        help='Show verbose output'
    )

    args = parser.parse_args()

    if args.verbose:
        logging.getLogger().setLevel(logging.DEBUG)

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

    # Determine rules directory
    if args.rules_dir:
        rules_dir = Path(args.rules_dir)
    else:
        rules_dir = Path(__file__).parent / config['output']['generated_rules_dir']

    if not rules_dir.exists():
        logger.error(f"Rules directory not found: {rules_dir}")
        logger.error("Please run 03_generate_rules.py first")
        sys.exit(1)

    # Validate rules
    validator = RuleValidator(config)
    results = validator.validate_directory(rules_dir)

    # Print summary
    print("\n" + "="*60)
    print("VALIDATION SUMMARY")
    print("="*60)
    print(f"Total files:          {results['total_files']}")
    print(f"Valid files:          {results['valid_files']}")
    print(f"Files with warnings:  {results['files_with_warnings']}")
    print(f"Files with errors:    {results['files_with_errors']}")
    print("="*60)

    if results['files_with_errors'] > 0:
        print("\n⚠️  Some files have errors. Please review and fix them.")
        sys.exit(1)
    elif results['files_with_warnings'] > 0:
        print("\n⚠️  Some files have warnings. Review recommended.")
        sys.exit(0)
    else:
        print("\n✅ All files are valid!")
        sys.exit(0)


if __name__ == '__main__':
    main()
