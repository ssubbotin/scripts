// ==UserScript==
// @name         GitHub Commit Stats
// @namespace    https://github.com/ssubbotin
// @version      1.0
// @description  Show added/removed lines for each commit on GitHub commits page
// @author       Sergey Subbotin
// @match        https://github.com/*/*/commits/*
// @match        https://github.com/*/*/commits
// @grant        none
// @license      MIT
// ==/UserScript==

(async function() {
    'use strict';

    const CACHE_KEY = 'github-commit-stats-cache';
    const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

    // Inject styles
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
            animation: commit-stats-pulse 1s infinite;
        }
        @keyframes commit-stats-pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
        }
    `;
    document.head.appendChild(style);

    // Load cache from localStorage
    function loadCache() {
        try {
            const cached = localStorage.getItem(CACHE_KEY);
            if (cached) {
                const data = JSON.parse(cached);
                const now = Date.now();
                for (const key in data) {
                    if (data[key].timestamp + CACHE_TTL < now) {
                        delete data[key];
                    }
                }
                return data;
            }
        } catch (e) {
            console.error('Failed to load cache:', e);
        }
        return {};
    }

    // Save cache to localStorage
    function saveCache(cache) {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
        } catch (e) {
            console.error('Failed to save cache:', e);
        }
    }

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
        match = html.match(/(\d[\d,]*)\s+additions?\s+and\s+(\d[\d,]*)\s+deletions?/i);
        if (match) {
            return {
                additions: parseInt(match[1].replace(/,/g, '')),
                deletions: parseInt(match[2].replace(/,/g, ''))
            };
        }

        return null;
    }

    // Fetch commit stats by scraping the commit page
    async function fetchCommitStats(url, cache) {
        const cacheKey = url;

        if (cache[cacheKey]) {
            return cache[cacheKey].stats;
        }

        try {
            const response = await fetch(url, {
                credentials: 'same-origin',
                headers: { 'Accept': 'text/html' }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const html = await response.text();
            const stats = parseStats(html);

            if (stats) {
                cache[cacheKey] = { stats, timestamp: Date.now() };
                saveCache(cache);
            }

            return stats;
        } catch (e) {
            console.error(`Failed to fetch ${url}:`, e);
            return null;
        }
    }

    // Find commit rows
    function findCommitRows() {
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

        return commits;
    }

    // Inject stats into page
    async function injectStats() {
        const cache = loadCache();
        const commits = findCommitRows();

        if (commits.size === 0) return;

        console.log(`[Commit Stats] Processing ${commits.size} commits`);

        let processed = 0;
        const total = commits.size;

        for (const [sha, { container, url }] of commits) {
            const loading = document.createElement('span');
            loading.className = 'commit-stats-loading';
            loading.textContent = `(${processed + 1}/${total})`;
            container.appendChild(loading);

            const stats = await fetchCommitStats(url, cache);
            loading.remove();

            if (stats) {
                const badge = document.createElement('span');
                badge.className = 'commit-stats-badge';
                badge.innerHTML = `
                    <span class="additions">+${stats.additions.toLocaleString()}</span>
                    <span class="deletions">-${stats.deletions.toLocaleString()}</span>
                `;
                container.appendChild(badge);
            }

            processed++;
            await new Promise(r => setTimeout(r, 100));
        }

        console.log(`[Commit Stats] Done processing ${processed} commits`);
    }

    // Observe DOM changes for dynamically loaded content
    function observeChanges() {
        const observer = new MutationObserver((mutations) => {
            let shouldUpdate = false;
            for (const mutation of mutations) {
                if (mutation.addedNodes.length > 0) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.querySelector?.('a[href*="/commit/"]') ||
                                node.matches?.('a[href*="/commit/"]')) {
                                shouldUpdate = true;
                                break;
                            }
                        }
                    }
                }
                if (shouldUpdate) break;
            }

            if (shouldUpdate) {
                clearTimeout(observer.timeout);
                observer.timeout = setTimeout(() => injectStats(), 500);
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    // Wait for page ready then initialize
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            injectStats();
            observeChanges();
        });
    } else {
        injectStats();
        observeChanges();
    }
})();
