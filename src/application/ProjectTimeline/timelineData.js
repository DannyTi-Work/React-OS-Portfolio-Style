import { TIMELINE_SNAPSHOT } from "./timelineSnapshot.js";

export const REPO_OWNER = "DannyTi-Work";
export const REPO_NAME = "React-OS-Portfolio-Style";
export const REPO_BRANCH = "main";
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const PAGE_SIZE = 10;
export const README_URL = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}/README.md`;
export const COMMITS_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/commits`;

const LIVE_TIMEOUT_MS = 5000;

let liveRoadmapCache = null;
const liveCommitsCache = new Map();

async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), LIVE_TIMEOUT_MS);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timeoutId);
    }
}

function parseLastPage(linkHeader) {
    if (!linkHeader) return null;
    const match = linkHeader.match(/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/);
    return match ? Number(match[1]) : null;
}

function extractRoadmap(markdown = "") {
    const lines = markdown.split(/\r?\n/);
    const selected = [];
    let capturing = false;

    for (const line of lines) {
        const headingMatch = line.match(/^##\s+(.*)$/);
        if (headingMatch) {
            const heading = headingMatch[1].trim();
            capturing = /ideal/i.test(heading) || /todo list/i.test(heading);
            if (capturing) selected.push(`## ${heading}`);
            continue;
        }
        if (capturing) selected.push(line);
    }

    return selected.join("\n").trim();
}

async function fetchLiveRoadmap() {
    if (liveRoadmapCache != null) return liveRoadmapCache;

    const response = await fetchWithTimeout(README_URL, {
        headers: { Accept: "text/plain" },
    });
    if (!response.ok) {
        throw new Error(`README request failed (${response.status})`);
    }

    const roadmap = extractRoadmap(await response.text());
    if (!roadmap) throw new Error("README roadmap sections not found");
    liveRoadmapCache = roadmap;
    return roadmap;
}

export function toCommitEntry(commit) {
    return {
        sha: commit.sha,
        message: commit.commit?.message ?? "",
        date: commit.commit?.author?.date ?? commit.commit?.committer?.date ?? "",
        url: commit.html_url ?? `${REPO_URL}/commit/${commit.sha}`,
    };
}

async function fetchLiveCommits(page) {
    const cached = liveCommitsCache.get(page);
    if (cached) return cached;

    const url = `${COMMITS_API_URL}?sha=${REPO_BRANCH}&per_page=${PAGE_SIZE}&page=${page}`;
    const response = await fetchWithTimeout(url, {
        headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) {
        throw new Error(`Commits request failed (${response.status})`);
    }

    const payload = await response.json();
    if (!Array.isArray(payload)) throw new Error("Unexpected commits response");

    const commits = payload.map(toCommitEntry);

    const totalPages = parseLastPage(response.headers.get("link")) ?? page;
    const result = { commits, totalPages };
    liveCommitsCache.set(page, result);
    return result;
}

function getSnapshotResult() {
    return {
        readme: extractRoadmap(TIMELINE_SNAPSHOT.readme),
        commits: TIMELINE_SNAPSHOT.commits,
        currentPage: 1,
        totalPages: 1,
        source: "snapshot",
    };
}

export async function loadTimelinePage(page) {
    try {
        const [readme, { commits, totalPages }] = await Promise.all([
            fetchLiveRoadmap(),
            fetchLiveCommits(page),
        ]);
        return {
            readme,
            commits,
            currentPage: page,
            totalPages: Math.max(1, totalPages),
            source: "live",
        };
    } catch {
        return getSnapshotResult();
    }
}
