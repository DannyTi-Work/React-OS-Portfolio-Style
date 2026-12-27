import { PROJECT_LIST_SNAPSHOT } from "./projectListSnapshot.js";

export const GITHUB_OWNER = "DannyTi-Work";
export const GITHUB_API_BASE = "https://api.github.com";
export const PUBLIC_REPOS_API_URL = `${GITHUB_API_BASE}/users/${GITHUB_OWNER}/repos?per_page=100&sort=updated`;

export const PROJECT_DESCRIPTION_OVERRIDES = {
    "React-OS-Portfolio-Style": "Danny's OS portfolio — a React 19 desktop-style portfolio with Note, Taskbar, Project Timeline, and Project List applications.",
    "webserver-archi-automation": "Linux web server automation for provisioning LEMP/LAMP stacks with per-domain isolation, Let's Encrypt TLS, and WordPress support.",
};

const LIVE_TIMEOUT_MS = 5000;

export function getLanguagesApiUrl(repoName) {
    return `${GITHUB_API_BASE}/repos/${GITHUB_OWNER}/${encodeURIComponent(repoName)}/languages`;
}

export function toExternalUrl(value) {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return "";
    return `https://${trimmed}`;
}

async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), LIVE_TIMEOUT_MS);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timeoutId);
    }
}

export function normalizeLanguages(languages, primaryLanguage) {
    const entries = Object.entries(languages && typeof languages === "object" ? languages : {})
        .filter(([, bytes]) => Number.isFinite(bytes) && bytes > 0);

    if (entries.length === 0 && primaryLanguage) {
        entries.push([primaryLanguage, 1]);
    }

    const totalBytes = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
    if (totalBytes === 0) return [];

    return entries
        .map(([name, bytes]) => ({
            name,
            bytes,
            share: (bytes / totalBytes) * 100,
        }))
        .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}

export function normalizeProject(repo, languages = {}) {
    const normalizedLanguages = normalizeLanguages(languages, repo.language);
    const updatedAt = repo.pushed_at || repo.updated_at || "";

    return {
        name: repo.name,
        description: repo.description || PROJECT_DESCRIPTION_OVERRIDES[repo.name] || "No description provided.",
        url: toExternalUrl(repo.html_url) || `https://github.com/${GITHUB_OWNER}/${repo.name}`,
        homepage: toExternalUrl(repo.homepage),
        language: repo.language || normalizedLanguages[0]?.name || "Other",
        languages: normalizedLanguages,
        stars: Number.isFinite(repo.stargazers_count) ? repo.stargazers_count : 0,
        topics: Array.isArray(repo.topics) ? repo.topics : [],
        isPrivate: Boolean(repo.private),
        updatedAt,
    };
}

function timeValue(value) {
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? time : 0;
}

export function sortProjects(projects) {
    return [...projects].sort((a, b) => (
        timeValue(b.updatedAt) - timeValue(a.updatedAt) || a.name.localeCompare(b.name)
    ));
}

async function fetchLiveProjects() {
    const response = await fetchWithTimeout(PUBLIC_REPOS_API_URL, {
        headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) {
        throw new Error(`GitHub repositories request failed (${response.status})`);
    }

    const payload = await response.json();
    if (!Array.isArray(payload)) throw new Error("Unexpected GitHub repositories response");

    const repos = payload.filter((repo) => repo && typeof repo.name === "string" && !repo.fork);
    return Promise.all(repos.map(async (repo) => {
        let languages = {};
        try {
            const languageResponse = await fetchWithTimeout(getLanguagesApiUrl(repo.name), {
                headers: { Accept: "application/vnd.github+json" },
            });
            if (languageResponse.ok) {
                languages = await languageResponse.json();
            }
        } catch {
            // A failed language breakdown falls back to the repository's primary language.
        }
        return normalizeProject(repo, languages);
    }));
}

export function mergeLiveProjects(liveProjects, snapshotProjects = PROJECT_LIST_SNAPSHOT.projects) {
    const liveNames = new Set(liveProjects.map((project) => project.name));
    const privateSnapshotProjects = snapshotProjects.filter(
        (project) => project.isPrivate && !liveNames.has(project.name)
    );
    return sortProjects([...liveProjects, ...privateSnapshotProjects]);
}

export async function loadProjectList() {
    try {
        const liveProjects = await fetchLiveProjects();
        if (liveProjects.length === 0) throw new Error("No public repositories found");
        return {
            projects: mergeLiveProjects(liveProjects),
            source: "live",
        };
    } catch {
        return {
            projects: sortProjects(PROJECT_LIST_SNAPSHOT.projects),
            source: "snapshot",
        };
    }
}

export function buildSkillList(projects) {
    const skills = new Map();

    for (const project of projects) {
        for (const language of project.languages ?? []) {
            let skill = skills.get(language.name);
            if (!skill) {
                skill = { name: language.name, bytes: 0, projects: [] };
                skills.set(language.name, skill);
            }
            skill.bytes += language.bytes;
            if (!skill.projects.includes(project.name)) {
                skill.projects.push(project.name);
            }
        }
    }

    const totalBytes = [...skills.values()].reduce((sum, skill) => sum + skill.bytes, 0) || 1;
    return [...skills.values()]
        .map((skill) => ({
            ...skill,
            share: (skill.bytes / totalBytes) * 100,
        }))
        .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}
