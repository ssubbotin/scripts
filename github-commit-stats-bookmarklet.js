// GitHub Commit Stats - Works with private repos by scraping commit pages
// Paste this in browser console on a GitHub commits page

(async function() {
    const style = document.createElement('style');
    style.textContent = `
        .commit-stats-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            margin-left: 8px;
            font-size: 12px;
            font-family: ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, monospace;
        }
        .commit-stats-badge .additions {
            color: #3fb950;
            font-weight: 500;
        }
        .commit-stats-badge .deletions {
            color: #f85149;
            font-weight: 500;
        }
        .commit-stats-loading {
            margin-left: 8px;
            font-size: 12px;
            color: #8b949e;
            animation: pulse 1s infinite;
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
        }
    `;
    document.head.appendChild(style);

    // Find all commit links and their containers
    const commitLinks = document.querySelectorAll('a[href*="/commit/"]');
    const commits = new Map();

    commitLinks.forEach(link => {
        const href = link.getAttribute('href');
        const match = href.match(/\/commit\/([a-f0-9]{40})/);
        if (match && !commits.has(match[1])) {
            const sha = match[1];
            let titleContainer = link.closest('h4') || link.closest('[class*="Title-module"]');
            if (titleContainer && !titleContainer.querySelector('.commit-stats-badge')) {
                commits.set(sha, { container: titleContainer, url: href });
            }
        }
    });

    console.log(`Found ${commits.size} unique commits`);

    // Parse stats from commit page HTML
    function parseStats(html) {
        // Method 1: Parse from embedded JSON (React app data)
        // Look for: "headerInfo":{"additions":628,"deletions":36,"filesChanged":10}
        let match = html.match(/"headerInfo"\s*:\s*\{\s*"additions"\s*:\s*(\d+)\s*,\s*"deletions"\s*:\s*(\d+)/);
        if (match) {
            return {
                additions: parseInt(match[1]),
                deletions: parseInt(match[2])
            };
        }

        // Method 2: Alternative JSON structure
        match = html.match(/"additions"\s*:\s*(\d+).*?"deletions"\s*:\s*(\d+).*?"filesChanged"/);
        if (match) {
            return {
                additions: parseInt(match[1]),
                deletions: parseInt(match[2])
            };
        }

        // Method 3: Fallback to text parsing
        // "Showing X changed files with Y additions and Z deletions"
        match = html.match(/(\d[\d,]*)\s+additions?\s+and\s+(\d[\d,]*)\s+deletions?/i);
        if (match) {
            return {
                additions: parseInt(match[1].replace(/,/g, '')),
                deletions: parseInt(match[2].replace(/,/g, ''))
            };
        }

        return null;
    }

    // Fetch commit page and extract stats
    async function fetchCommitStats(url) {
        try {
            const response = await fetch(url, {
                credentials: 'same-origin',
                headers: { 'Accept': 'text/html' }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const html = await response.text();
            return parseStats(html);
        } catch (e) {
            console.error(`Failed to fetch ${url}:`, e);
            return null;
        }
    }

    // Process commits
    let processed = 0;
    const total = commits.size;

    for (const [sha, { container, url }] of commits) {
        const loading = document.createElement('span');
        loading.className = 'commit-stats-loading';
        loading.textContent = `(${processed + 1}/${total})`;
        container.appendChild(loading);

        const stats = await fetchCommitStats(url);
        loading.remove();

        if (stats) {
            const badge = document.createElement('span');
            badge.className = 'commit-stats-badge';
            badge.innerHTML = `
                <span class="additions">+${stats.additions.toLocaleString()}</span>
                <span class="deletions">-${stats.deletions.toLocaleString()}</span>
            `;
            container.appendChild(badge);
            console.log(`${sha.slice(0,7)}: +${stats.additions} -${stats.deletions}`);
        } else {
            console.log(`${sha.slice(0,7)}: no stats found`);
        }

        processed++;
        await new Promise(r => setTimeout(r, 150));
    }

    console.log(`Done! Processed ${processed} commits.`);
})();
