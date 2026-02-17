# Quick Start Guide

This guide will help you get started with the Theorem Dictionary Automatic Construction System in 5 minutes.

## Prerequisites

```bash
cd engine/scripts/theorem-dictionary
py -m pip install -r requirements.txt
```

## Basic Usage (Test Mode)

Run the entire pipeline on a small dataset (5 theorems) to verify everything works:

```bash
# Step 1: Scrape 5 sample theorems
py 01_scrape_proofwiki.py --test-mode

# Step 2: Parse the scraped theorems
py 02_parse_theorems.py

# Step 3: Generate rule JSON files (preview mode)
py 03_generate_rules.py --dry-run

# Step 4: Generate rule JSON files (actual)
py 03_generate_rules.py

# Step 5: Generate translation templates
py 04_generate_translations.py

# Step 6: Validate generated rules
py validate_generated_rules.py
```

## Check Results

After running the pipeline:

```bash
# View scraped data
cat ../data/raw_theorems.json

# View parsed theorems
cat ../data/parsed_theorems.json

# View generated rules
ls ../data/generated_rules/

# View generated translations
cat ../data/generated_translations/new_fact_kinds.json
```

## Full Production Run

Once you've verified the test run works:

```bash
# Scrape up to 100 pages per category
py 01_scrape_proofwiki.py

# Run the rest of the pipeline
py 02_parse_theorems.py
py 03_generate_rules.py
py 04_generate_translations.py
py validate_generated_rules.py
```

## Review and Integration

1. **Review generated files**:
   - Open each file in `../data/generated_rules/`
   - Check variable assignments
   - Verify logical correctness
   - Remove `[REVIEW NEEDED]` markers when satisfied

2. **Integration**:
   ```bash
   # Copy approved rules
   cp ../data/generated_rules/geo.newRule.json ../../rules/geo/

   # Manually merge translations
   # Edit ../../translations/geo/ja.json
   # Add content from ../data/generated_translations/new_fact_kinds.json
   ```

3. **Test in Theoremia**:
   ```bash
   cd ../../../  # Back to engine root
   npm run build

   cd ../puzzle
   npm run dev
   # Test the new rules in the puzzle UI
   ```

## Troubleshooting

If you encounter issues:

1. Check logs in `../data/*.log`
2. Review README.md troubleshooting section
3. Run validation script to identify problems

## Next Steps

- Read README.md for detailed documentation
- Adjust `config.json` to customize scraping
- Extend `THEOREM_PATTERNS` in `02_parse_theorems.py` for better matching
- Add more ProofWiki categories to scrape

---

**Happy theorem hunting! 🎓**
