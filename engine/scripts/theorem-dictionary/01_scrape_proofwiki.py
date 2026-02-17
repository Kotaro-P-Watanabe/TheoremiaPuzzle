#!/usr/bin/env python3
"""
ProofWiki API Client for Theorem Dictionary Extraction

This script scrapes geometric theorems from ProofWiki using the MediaWiki API.
It fetches pages from specified categories and saves them as structured JSON data.

License: CC-BY-SA 3.0 (for ProofWiki content)
"""

import argparse
import json
import logging
import os
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional

import requests
from dateutil.parser import parse as parse_date


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler('../data/scraping.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)


class ProofWikiClient:
    """Client for interacting with ProofWiki's MediaWiki API."""

    def __init__(self, config: Dict):
        """
        Initialize the ProofWiki API client.

        Args:
            config: Configuration dictionary from config.json
        """
        self.api_url = config['proofwiki']['api_url']
        self.categories = config['proofwiki']['categories']
        self.rate_limit = config['proofwiki']['rate_limit_seconds']
        self.user_agent = config['proofwiki']['user_agent']
        self.max_pages = config['proofwiki']['max_pages_per_category']
        self.retry_max = config['proofwiki']['retry_max_attempts']
        self.retry_backoff = config['proofwiki']['retry_backoff_base']
        self.save_interval = config['output']['save_progress_every_n_pages']

        self.session = requests.Session()
        self.session.headers.update({'User-Agent': self.user_agent})

        self.last_request_time = 0
        self.theorems = []

        logger.info(f"ProofWiki client initialized with {len(self.categories)} categories")

    def _wait_for_rate_limit(self):
        """Enforce rate limiting between API requests."""
        elapsed = time.time() - self.last_request_time
        if elapsed < self.rate_limit:
            sleep_time = self.rate_limit - elapsed
            logger.debug(f"Rate limiting: sleeping for {sleep_time:.2f}s")
            time.sleep(sleep_time)
        self.last_request_time = time.time()

    def _make_request(self, params: Dict, attempt: int = 1) -> Optional[Dict]:
        """
        Make an API request with retry logic.

        Args:
            params: Query parameters for the API request
            attempt: Current retry attempt number

        Returns:
            JSON response data or None if all retries failed
        """
        self._wait_for_rate_limit()

        try:
            response = self.session.get(self.api_url, params=params, timeout=30)
            response.raise_for_status()
            return response.json()
        except requests.exceptions.RequestException as e:
            logger.warning(f"Request failed (attempt {attempt}/{self.retry_max}): {e}")

            if attempt < self.retry_max:
                # Exponential backoff
                backoff_time = self.retry_backoff * (2 ** (attempt - 1))
                logger.info(f"Retrying in {backoff_time}s...")
                time.sleep(backoff_time)
                return self._make_request(params, attempt + 1)
            else:
                logger.error(f"Failed after {self.retry_max} attempts")
                return None

    def get_category_members(self, category: str, limit: Optional[int] = None) -> List[Dict]:
        """
        Fetch all pages in a category.

        Args:
            category: Category name (e.g., "Category:Triangles")
            limit: Maximum number of pages to fetch (None for all)

        Returns:
            List of page dictionaries with 'pageid', 'title', and 'ns' fields
        """
        logger.info(f"Fetching members of {category}")

        members = []
        continue_token = None
        max_limit = limit or self.max_pages

        while True:
            params = {
                'action': 'query',
                'list': 'categorymembers',
                'cmtitle': category,
                'cmlimit': min(50, max_limit - len(members)),  # API limit is 50 per request
                'cmtype': 'page',  # Only get pages, not subcategories
                'format': 'json'
            }

            if continue_token:
                params['cmcontinue'] = continue_token

            data = self._make_request(params)
            if not data:
                logger.error(f"Failed to fetch members from {category}")
                break

            batch = data.get('query', {}).get('categorymembers', [])
            members.extend(batch)
            logger.info(f"  Fetched {len(batch)} pages (total: {len(members)})")

            # Check for continuation
            continue_token = data.get('continue', {}).get('cmcontinue')
            if not continue_token or len(members) >= max_limit:
                break

        logger.info(f"Total pages from {category}: {len(members)}")
        return members[:max_limit]

    def get_page_content(self, page_id: int, title: str) -> Optional[Dict]:
        """
        Fetch full content and metadata for a page.

        Args:
            page_id: MediaWiki page ID
            title: Page title

        Returns:
            Dictionary with page content and metadata, or None if failed
        """
        logger.debug(f"Fetching content for page {page_id}: {title}")

        params = {
            'action': 'query',
            'pageids': page_id,
            'prop': 'revisions|categories|info',
            'rvprop': 'content',
            'rvslots': 'main',
            'format': 'json'
        }

        data = self._make_request(params)
        if not data:
            return None

        page_data = data.get('query', {}).get('pages', {}).get(str(page_id))
        if not page_data:
            logger.warning(f"No data returned for page {page_id}")
            return None

        # Extract content
        revisions = page_data.get('revisions', [])
        content = ""
        if revisions:
            content = revisions[0].get('slots', {}).get('main', {}).get('*', '')

        # Extract categories
        categories = []
        for cat in page_data.get('categories', []):
            cat_title = cat.get('title', '').replace('Category:', '')
            categories.append(cat_title)

        # Parse also-known-as and related theorems from content
        also_known_as = self._extract_also_known_as(content)
        related_theorems = self._extract_related_theorems(content)

        return {
            'page_id': page_id,
            'title': title,
            'categories': categories,
            'content': content,
            'also_known_as': also_known_as,
            'related_theorems': related_theorems,
            'scraped_at': datetime.utcnow().isoformat() + 'Z'
        }

    def _extract_also_known_as(self, content: str) -> List[str]:
        """Extract alternative names from theorem content."""
        also_known_as = []

        # Look for "Also known as" or "Also see" sections
        lines = content.split('\n')
        in_aka_section = False

        for line in lines:
            if '== Also known as ==' in line or '==Also known as==' in line:
                in_aka_section = True
                continue
            elif line.startswith('==') and in_aka_section:
                break
            elif in_aka_section and line.strip():
                # Extract text between [[ ]] or after *
                if '[[' in line:
                    start = line.find('[[') + 2
                    end = line.find(']]', start)
                    if end > start:
                        name = line[start:end].split('|')[-1]  # Get display text after |
                        also_known_as.append(name.strip())
                elif line.startswith('*'):
                    name = line[1:].strip()
                    also_known_as.append(name)

        return also_known_as

    def _extract_related_theorems(self, content: str) -> List[str]:
        """Extract related theorem references from content."""
        related = []

        # Look for "Also see" or "Related results" sections
        lines = content.split('\n')
        in_related_section = False

        for line in lines:
            if '== Also see ==' in line or '==Also see==' in line or \
               '== Related results ==' in line or '==Related results==' in line:
                in_related_section = True
                continue
            elif line.startswith('==') and in_related_section:
                break
            elif in_related_section and '[[' in line:
                start = line.find('[[') + 2
                end = line.find(']]', start)
                if end > start:
                    theorem = line[start:end].split('|')[0]  # Get link target before |
                    related.append(theorem.strip())

        return related

    def scrape_all_categories(self, test_mode: bool = False, limit_per_category: Optional[int] = None):
        """
        Scrape theorems from all configured categories.

        Args:
            test_mode: If True, only fetch first 5 pages total (for testing)
            limit_per_category: Override max pages per category
        """
        total_pages = 0
        test_limit = 5 if test_mode else None

        for category in self.categories:
            if test_mode and total_pages >= test_limit:
                logger.info(f"Test mode: reached limit of {test_limit} pages")
                break

            logger.info(f"\n{'='*60}")
            logger.info(f"Processing category: {category}")
            logger.info(f"{'='*60}")

            # Get category members
            limit = limit_per_category or self.max_pages
            if test_mode:
                limit = min(limit, test_limit - total_pages)

            members = self.get_category_members(category, limit)

            # Fetch content for each page
            for i, member in enumerate(members, 1):
                page_id = member['pageid']
                title = member['title']

                logger.info(f"[{i}/{len(members)}] Processing: {title}")

                page_data = self.get_page_content(page_id, title)
                if page_data:
                    self.theorems.append(page_data)
                    total_pages += 1
                else:
                    logger.warning(f"  Failed to fetch content for {title}")

                # Save progress periodically
                if total_pages > 0 and total_pages % self.save_interval == 0:
                    self._save_progress()

        logger.info(f"\nScraping complete. Total theorems collected: {len(self.theorems)}")

    def _save_progress(self):
        """Save current progress to file."""
        output_path = Path(__file__).parent / '../data/raw_theorems.json'
        logger.info(f"Saving progress to {output_path}")

        try:
            output_path.parent.mkdir(parents=True, exist_ok=True)
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(self.theorems, f, indent=2, ensure_ascii=False)
            logger.info(f"  Saved {len(self.theorems)} theorems")
        except Exception as e:
            logger.error(f"Failed to save progress: {e}")

    def save_results(self, output_path: str):
        """
        Save final results to JSON file.

        Args:
            output_path: Path to output JSON file
        """
        logger.info(f"Saving final results to {output_path}")

        try:
            output_file = Path(output_path)
            output_file.parent.mkdir(parents=True, exist_ok=True)

            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(self.theorems, f, indent=2, ensure_ascii=False)

            logger.info(f"Successfully saved {len(self.theorems)} theorems to {output_path}")
        except Exception as e:
            logger.error(f"Failed to save results: {e}")
            raise


def main():
    """Main entry point for the scraper."""
    parser = argparse.ArgumentParser(
        description='Scrape geometric theorems from ProofWiki'
    )
    parser.add_argument(
        '--test-mode',
        action='store_true',
        help='Test mode: only fetch 5 pages total'
    )
    parser.add_argument(
        '--limit',
        type=int,
        help='Override max pages per category'
    )
    parser.add_argument(
        '--config',
        default='config.json',
        help='Path to configuration file (default: config.json)'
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

    # Initialize client and scrape
    client = ProofWikiClient(config)

    try:
        client.scrape_all_categories(
            test_mode=args.test_mode,
            limit_per_category=args.limit
        )

        # Save results
        output_path = args.output or Path(__file__).parent / config['output']['raw_theorems']
        client.save_results(output_path)

        logger.info("\n" + "="*60)
        logger.info("SCRAPING COMPLETED SUCCESSFULLY")
        logger.info(f"Total theorems: {len(client.theorems)}")
        logger.info(f"Output file: {output_path}")
        logger.info("="*60)

    except KeyboardInterrupt:
        logger.info("\n\nScraping interrupted by user")
        logger.info("Saving partial results...")
        client._save_progress()
        sys.exit(0)
    except Exception as e:
        logger.exception(f"Unexpected error during scraping: {e}")
        logger.info("Attempting to save partial results...")
        client._save_progress()
        sys.exit(1)


if __name__ == '__main__':
    main()
