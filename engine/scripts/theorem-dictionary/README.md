# Theoremia Theorem Dictionary - Automatic Construction System

This system automatically extracts geometric theorems from online sources (ProofWiki, Lean Mathlib) and converts them into Theoremia inference engine rule JSON format.

## Overview

The system provides a **semi-automated pipeline** for building a geometric theorem dictionary:

- **Fully Automated**: Data extraction, file generation, duplicate checking
- **Partially Automated**: Theorem classification, fact kind inference, translation templates
- **Manual Review Required**: Variable assignments, logical correctness, translation quality

## Directory Structure

```
theorem-dictionary/
├── 01_scrape_proofwiki.py          # ProofWiki API client ✅
├── 02_parse_theorems.py             # Theorem data analysis ✅
├── 03_generate_rules.py             # Rule JSON generation ✅
├── 04_generate_translations.py      # Translation template generation ✅
├── validate_generated_rules.py      # Validation script ✅
├── config.json                      # Configuration settings
├── requirements.txt                 # Python dependencies
└── README.md                        # This file

../data/
├── raw_theorems.json               # Scraped data
├── parsed_theorems.json            # Parsed data
├── generated_rules/                # Generated rules (for review)
├── generated_translations/         # Generated translations (for review)
├── scraping.log                    # Scraping logs
├── parsing.log                     # Parsing logs
├── generation.log                  # Generation logs
└── translation.log                 # Translation logs
```

## Prerequisites

### Python Environment

```bash
cd engine/scripts/theorem-dictionary
pip install -r requirements.txt
```

### Required Dependencies

- Python 3.8+
- `requests` - HTTP client for API calls
- `python-dateutil` - Date parsing utilities

## Phase 1: Data Extraction (Fully Automated)

### Scraping ProofWiki

The `01_scrape_proofwiki.py` script fetches geometric theorems from ProofWiki using the MediaWiki API.

#### Basic Usage

```bash
# Full scraping (up to 100 pages per category)
python 01_scrape_proofwiki.py

# Test mode (only 5 pages total)
python 01_scrape_proofwiki.py --test-mode

# Custom limit per category
python 01_scrape_proofwiki.py --limit 20

# Custom output path
python 01_scrape_proofwiki.py --output ../data/my_theorems.json
```

#### Configuration

Edit `config.json` to customize:

- **Categories**: Which ProofWiki categories to scrape
- **Rate Limiting**: Request interval (default: 1 second)
- **Retry Logic**: Max attempts and backoff strategy
- **Output Paths**: Where to save results

Example configuration:

```json
{
  "proofwiki": {
    "api_url": "https://proofwiki.org/w/api.php",
    "categories": [
      "Category:Triangles",
      "Category:Congruence (Geometry)",
      "Category:Angles"
    ],
    "rate_limit_seconds": 1,
    "max_pages_per_category": 100
  }
}
```

#### Output Format

The scraper generates `raw_theorems.json` with the following structure:

```json
[
  {
    "page_id": 12345,
    "title": "Triangle Side-Angle-Side Congruence",
    "categories": ["Triangles", "Congruence (Geometry)"],
    "content": "...(full MediaWiki markup)...",
    "also_known_as": ["SAS", "SAS Condition"],
    "related_theorems": ["Triangle Side-Side-Side Congruence"],
    "scraped_at": "2026-02-17T00:00:00Z"
  }
]
```

#### Features

- **Rate Limiting**: Respects 1-second interval between requests
- **Retry Logic**: Exponential backoff (1s → 2s → 4s) for failed requests
- **Progress Saving**: Saves every 50 pages to prevent data loss
- **Graceful Interruption**: Saves partial results on Ctrl+C
- **Logging**: Detailed logs in `../data/scraping.log`

## Phase 2: Theorem Parsing (Partially Automated) ✅

The `02_parse_theorems.py` script:

1. Loads `raw_theorems.json`
2. Applies pattern matching to detect theorem types
3. Suggests fact kinds based on existing patterns
4. Calculates confidence scores
5. Outputs `parsed_theorems.json`

### Features

- **Keyword Matching**: Detects congruence, isosceles, parallel theorems
- **Pattern Recognition**: Extracts premise/conclusion structure
- **Confidence Scoring**: 0.0-1.0 based on match quality
- **Review Flags**: Marks low-confidence items for manual review
- **14 Theorem Patterns**: Pre-defined patterns for common geometric theorems

### Usage

```bash
# Parse all theorems
python 02_parse_theorems.py

# Don't skip low confidence theorems
python 02_parse_theorems.py --no-skip-low

# Custom input/output paths
python 02_parse_theorems.py --input ../data/my_theorems.json --output ../data/my_parsed.json
```

## Phase 3: Rule Generation (Partially Automated) ✅

The `03_generate_rules.py` script:

1. Loads `parsed_theorems.json`
2. Generates rule JSON files following the template format
3. Assigns generic variables ($A, $B, $C, ...)
4. Adds review notes and metadata
5. Outputs to `../data/generated_rules/`

### Usage

```bash
# Generate all rules
python 03_generate_rules.py

# Dry run (show what would be generated)
python 03_generate_rules.py --dry-run

# Custom paths
python 03_generate_rules.py --input ../data/my_parsed.json --output-dir ../data/my_rules
```

### Output Example

```json
{
  "id": "geo.sasCongruence",
  "premises": [
    {"kind": "geo.eqLength", "args": ["$A","$B","$D","$E"]},
    {"kind": "geo.eqAngle", "args": ["$A","$B","$C","$D","$E","$F"]},
    {"kind": "geo.eqLength", "args": ["$B","$C","$E","$F"]}
  ],
  "conclusions": [
    {"kind": "geo.congruence", "args": ["$A","$B","$C","$D","$E","$F"]}
  ],
  "ja": {
    "short": "2辺夾角相等の合同条件(SAS) [REVIEW NEEDED]",
    "long": "2つの対応する辺とその間の角がそれぞれ等しいなら、その三角形は合同である。 [REVIEW NEEDED]"
  },
  "_metadata": {
    "source": "ProofWiki",
    "source_url": "https://proofwiki.org/wiki/Triangle_Side-Angle-Side_Congruence",
    "license": "CC-BY-SA 3.0",
    "auto_generated": true,
    "confidence": 0.85,
    "generated_at": "2026-02-17T00:00:00Z",
    "review_notes": [
      "変数の割り当てを確認してください",
      "前提条件の順序を確認してください"
    ]
  }
}
```

## Phase 4: Translation Generation (Partially Automated) ✅

The `04_generate_translations.py` script:

1. Extracts new fact kinds from generated rules
2. Compares with existing `translations/geo/ja.json`
3. Generates translation templates for missing kinds
4. Outputs to `../data/generated_translations/`

### Features

- **Smart Templates**: Uses predefined templates for common fact kinds
- **Pattern Inference**: Infers translations from similar existing kinds
- **Fallback Generation**: Creates generic templates for unknown kinds
- **Duplicate Detection**: Only generates templates for new fact kinds

### Usage

```bash
# Generate translation templates
python 04_generate_translations.py

# Custom paths
python 04_generate_translations.py --rules-dir ../data/my_rules --output ../data/my_translations.json
```

## Validation: Rule Quality Checking ✅

The `validate_generated_rules.py` script validates generated rule JSON files to ensure quality and correctness.

### Validation Checks

- **Schema Validation**: Required fields (id, premises, conclusions, ja)
- **ID Format**: Rule IDs must start with 'geo.'
- **Duplicate Detection**: Checks against existing rules
- **Variable Naming**: Variables should start with '$'
- **Translation Completeness**: Checks for [TODO] and [REVIEW NEEDED] markers
- **Metadata Review**: Flags low confidence and rules needing review

### Usage

```bash
# Validate all generated rules (default: ../data/generated_rules/)
python validate_generated_rules.py

# Validate specific directory
python validate_generated_rules.py path/to/rules

# Verbose output
python validate_generated_rules.py --verbose
```

### Output

The validator reports:
- ✅ Valid files (no errors or warnings)
- ⚠️  Files with warnings (review recommended)
- ❌ Files with errors (must fix before integration)

## Phase 5: Review & Integration Workflow

### 1. Run the Pipeline

```bash
cd engine/scripts/theorem-dictionary

# Step 1: Scrape data
python 01_scrape_proofwiki.py --test-mode  # Test first
python 01_scrape_proofwiki.py              # Full scraping

# Step 2: Parse theorems
python 02_parse_theorems.py

# Step 3: Generate rules
python 03_generate_rules.py --dry-run      # Preview first
python 03_generate_rules.py                # Generate files

# Step 4: Generate translations
python 04_generate_translations.py

# Step 5: Validate generated rules
python validate_generated_rules.py
```

### 2. Review Generated Files

```bash
# Open generated rules for review
ls ../data/generated_rules/

# Check each JSON file:
# - Are variable assignments correct?
# - Are premises logically sound?
# - Does the conclusion follow from premises?
# - Review the _metadata.review_notes
```

### 3. Manual Corrections

Edit generated files to fix:
- Variable naming and ordering
- Premise/conclusion logic
- Translation text quality
- Edge cases

Remove `[REVIEW NEEDED]` markers when satisfied.

### 4. Approve and Mark

Add to metadata:
```json
"_metadata": {
  "approved": true,
  "reviewed_by": "human",
  "reviewed_at": "2026-02-17T12:00:00Z"
}
```

### 5. Integration

```bash
# Copy approved rules to production
cp ../data/generated_rules/geo.newTheorem.json ../../rules/geo/

# Manually merge translations
# Edit ../../translations/geo/ja.json
# Add new fact kind translations from ../data/generated_translations/
```

### 6. Testing

```bash
cd ../../../  # Back to engine root
npm run build

cd ../puzzle
npm run dev

# Test the new rules in the puzzle UI
```

## Quality Control

### Confidence Score Thresholds

- **High (> 0.8)**: Generate rule automatically
- **Medium (0.5-0.8)**: Generate with `[REVIEW NEEDED]` markers
- **Low (< 0.5)**: Skip or create placeholder only

### Review Checklist

Before integrating a generated rule:

- [ ] Rule ID does not duplicate existing rules
- [ ] Premises are logically correct
- [ ] Conclusion can be derived from premises
- [ ] Variable names are consistent
- [ ] Japanese translation is natural
- [ ] Edge cases are considered
- [ ] No contradiction with existing rules

## Troubleshooting

### Scraper Issues

**Problem**: `Failed to fetch members from Category:X`
- **Solution**: Check internet connection, verify category name exists on ProofWiki

**Problem**: `Rate limit exceeded` or `429 Too Many Requests`
- **Solution**: Increase `rate_limit_seconds` in config.json

**Problem**: `Module 'requests' not found`
- **Solution**: Run `pip install -r requirements.txt`

### Data Quality Issues

**Problem**: Scraped content contains too much markup
- **Solution**: Improve parsing logic in Phase 2 (pattern matching)

**Problem**: Low confidence scores on valid theorems
- **Solution**: Adjust THEOREM_PATTERNS in `02_parse_theorems.py`

## Credits & Licenses

This system extracts theorem data from the following sources:

### ProofWiki

- **URL**: https://proofwiki.org
- **License**: CC-BY-SA 3.0 (Creative Commons Attribution-ShareAlike)
- **Requirements**:
  - Attribution: Link to original page (stored in `_metadata.source_url`)
  - ShareAlike: Derivative works must use compatible license
  - Indicate Changes: Mark that content was auto-generated and possibly modified

**Generated rules derived from ProofWiki content include:**
- Source URL in metadata
- License field: `"license": "CC-BY-SA 3.0"`
- Auto-generation timestamp
- Review notes indicating potential changes

### Lean Mathlib (Planned)

- **URL**: https://github.com/leanprover-community/mathlib4
- **License**: Apache 2.0
- **Requirements**:
  - License notice in NOTICE file
  - Attribution in credits

## Development Roadmap

### ✅ Phase 1: Completed
- [x] ProofWiki API scraper
- [x] Configuration system
- [x] Retry logic and rate limiting
- [x] Progress saving
- [x] Documentation

### ✅ Phase 2: Completed
- [x] Theorem parsing with pattern matching
- [x] Confidence scoring algorithm
- [x] Fact kind inference
- [x] 14 pre-defined theorem patterns

### ✅ Phase 3: Completed
- [x] Rule JSON generation
- [x] Variable assignment heuristics
- [x] Metadata embedding
- [x] Dry-run mode

### ✅ Phase 4: Completed
- [x] Translation template generation
- [x] Fact kind extraction
- [x] Smart template inference
- [x] Duplicate detection

### ✅ Phase 5: Completed
- [x] Integration workflow documentation
- [x] Validation scripts
- [x] Comprehensive error checking
- [x] Review checklist

### 📋 Future Enhancements
- [ ] Lean Mathlib scraper integration
- [ ] Machine learning for pattern matching
- [ ] Automated testing framework
- [ ] Web UI for rule review

## Expected Outcomes

### Short Term (1-2 weeks)
- 50-100 theorem metadata entries
- 10-20 rule templates generated
- Basic workflow established

### Medium Term (1 month)
- 20-30 new rules integrated
- Automated pipeline stabilized
- Review process optimized

### Long Term (3 months)
- 100+ theorem database
- Continuous update mechanism
- Extension to other math domains

## Contributing

When adding new theorem sources or improving parsing logic:

1. Update `config.json` with new categories or settings
2. Extend pattern matching in `02_parse_theorems.py` (see THEOREM_PATTERNS)
3. Add unit tests for new patterns
4. Document changes in this README
5. Update the roadmap

## Support

For issues or questions:
- Check the troubleshooting section above
- Review logs in `../data/scraping.log`
- Consult the ProofWiki API documentation: https://proofwiki.org/wiki/Help:API

---

**Last Updated**: 2026-02-17
**Version**: 1.0.0 (Phase 1 Complete)
