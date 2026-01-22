# Scripts

A collection of useful browser scripts and userscripts.

## GitHub Commit Stats

Shows added/removed lines for each commit directly on GitHub's commits page.

![Example](https://img.shields.io/badge/+628-green) ![Example](https://img.shields.io/badge/--36-red)

### Features

- Displays `+additions` / `-deletions` badges next to each commit message
- Works with both public and private repositories
- Caches results in localStorage (24h TTL) to avoid re-fetching
- Handles dynamically loaded content (infinite scroll)
- Respects GitHub's rate limits

### Installation

#### Option 1: Userscript (recommended)

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Greasemonkey](https://www.greasespot.net/)
2. Click on `github-commit-stats.user.js` and select "Raw"
3. Your userscript manager will prompt to install

#### Option 2: Browser Console

1. Navigate to any GitHub commits page
2. Open DevTools (F12) → Console
3. Paste the contents of `github-commit-stats-bookmarklet.js`
4. Press Enter

### How It Works

The script fetches each commit's detail page and extracts the total additions/deletions from GitHub's embedded React data (`headerInfo` JSON). This approach works with private repositories since it uses your existing browser session.

## License

MIT License - see [LICENSE](LICENSE)
