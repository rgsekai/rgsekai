import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "rgsekai";
const TOKEN = process.env.GITHUB_TOKEN || "";

const headers = {
  "User-Agent": "rgsekai-profile-generator",
  Accept: "application/vnd.github+json",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapText(text, maxChars, maxLines) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["No description provided."];
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
  }
  return lines;
}

function formatRelativeDate(iso) {
  if (!iso) return "Recently";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toISOString().slice(0, 10);
}

const LANG_COLORS = {
  Kotlin: "#A97BFF",
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Java: "#b07219",
  Python: "#3572A5",
  Rust: "#dea584",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
};

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

function renderTerminalSvg({ user, totalStars, topLanguages, latestRepo }) {
  const login = escapeXml(user.login || USERNAME);
  const name = escapeXml(user.name || "Rinku");
  const repos = user.public_repos ?? 0;
  const followers = user.followers ?? 0;
  const langs = escapeXml(topLanguages.slice(0, 3).join(", ") || "Kotlin, JS");
  const focus = escapeXml(latestRepo?.name || "sekai-tune");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="270" viewBox="0 0 460 270" role="img" aria-label="Dynamic Terminal Profile for ${login}">
  <defs>
    <linearGradient id="termBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b101b"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
  </defs>

  <rect x="0.5" y="0.5" width="459" height="269" rx="14" fill="url(#termBg)" stroke="#30363d" stroke-width="1"/>
  <!-- Title bar -->
  <path d="M1 14.5 A13.5 13.5 0 0 1 14.5 1 H445.5 A13.5 13.5 0 0 1 459 14.5 V34 H1 Z" fill="#161b22"/>
  <line x1="1" y1="34" x2="459" y2="34" stroke="#30363d" stroke-width="1"/>
  <circle cx="20" cy="17.5" r="5.5" fill="#ff5f56"/>
  <circle cx="38" cy="17.5" r="5.5" fill="#ffbd2e"/>
  <circle cx="56" cy="17.5" r="5.5" fill="#27c93f"/>
  <text x="230" y="21.5" text-anchor="middle" font-family="'SFMono-Regular', Consolas, monospace" font-size="11.5" fill="#8b949e">${login}@github: ~</text>

  <!-- Prompt -->
  <text x="20" y="60" font-family="'SFMono-Regular', Consolas, monospace" font-size="13" fill="#1db954">❯ <tspan fill="#e2e8f0">neofetch --profile</tspan></text>

  <!-- Key-Value Terminal Output -->
  <text x="20" y="88" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">user<tspan fill="#64748b">      :</tspan> <tspan fill="#f8fafc">${name} (@${login})</tspan></text>
  <text x="20" y="110" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">role<tspan fill="#64748b">      :</tspan> <tspan fill="#f8fafc">Android &amp; AI-Assisted Builder</tspan></text>
  <text x="20" y="132" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">building<tspan fill="#64748b">  :</tspan> <tspan fill="#a855f7">${focus}</tspan></text>
  <text x="20" y="154" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">languages<tspan fill="#64748b"> :</tspan> <tspan fill="#f8fafc">${langs}</tspan></text>
  <text x="20" y="176" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">stats<tspan fill="#64748b">     :</tspan> <tspan fill="#f8fafc">${repos} repos  •  ${totalStars} stars  •  ${followers} followers</tspan></text>
  <text x="20" y="198" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">ai_stack<tspan fill="#64748b">  :</tspan> <tspan fill="#f8fafc">Gemini • Claude • ChatGPT</tspan></text>
  <text x="20" y="220" font-family="'SFMono-Regular', Consolas, monospace" font-size="12.5" fill="#38bdf8">motto<tspan fill="#64748b">     :</tspan> <tspan fill="#1db954">"Code for fun || Build for all"</tspan></text>

  <!-- Blinking cursor -->
  <text x="20" y="248" font-family="'SFMono-Regular', Consolas, monospace" font-size="13" fill="#1db954">❯ <tspan fill="#e2e8f0">_</tspan>
    <animate attributeName="opacity" values="1;0.2;1" dur="1.1s" repeatCount="indefinite"/>
  </text>
</svg>`;
}

function renderLatestProjectSvg({ repo }) {
  const name = escapeXml(repo?.name || "sekai-tune");
  const descLines = wrapText(
    repo?.description || "Open-source, privacy-focused YouTube Music client for Android.",
    42,
    3,
  ).map(escapeXml);
  const lang = escapeXml(repo?.language || "Kotlin");
  const langColor = LANG_COLORS[repo?.language] || "#A97BFF";
  const stars = repo?.stargazers_count ?? 0;
  const forks = repo?.forks_count ?? 0;
  const updated = escapeXml(formatRelativeDate(repo?.pushed_at));

  const descSvg = descLines
    .map((line, idx) => `<text x="24" y="${120 + idx * 20}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="#94a3b8">${line}</text>`)
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="270" viewBox="0 0 380 270" role="img" aria-label="Latest Project: ${name}">
  <defs>
    <linearGradient id="projBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1117"/>
      <stop offset="100%" stop-color="#161b22"/>
    </linearGradient>
    <radialGradient id="projGlow" cx="85%" cy="15%" r="55%">
      <stop offset="0%" stop-color="#a855f7" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#a855f7" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect x="0.5" y="0.5" width="379" height="269" rx="14" fill="url(#projBg)" stroke="#30363d" stroke-width="1"/>
  <rect x="0.5" y="0.5" width="379" height="269" rx="14" fill="url(#projGlow)"/>

  <!-- Header badge -->
  <circle cx="30" cy="34" r="4.5" fill="#1db954">
    <animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite"/>
  </circle>
  <text x="42" y="38" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="1" fill="#1db954">LATEST PROJECT</text>
  <text x="356" y="38" text-anchor="end" font-family="'SFMono-Regular', Consolas, monospace" font-size="11" fill="#64748b">pushed ${updated}</text>

  <line x1="24" y1="54" x2="356" y2="54" stroke="#21262d" stroke-width="1"/>

  <!-- Repo Title -->
  <text x="24" y="88" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="22" font-weight="800" fill="#f8fafc">${name}</text>

  <!-- Description -->
  ${descSvg}

  <!-- Footer stats -->
  <line x1="24" y1="212" x2="356" y2="212" stroke="#21262d" stroke-width="1"/>
  <circle cx="30" cy="238" r="5.5" fill="${langColor}"/>
  <text x="42" y="242" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" font-weight="600" fill="#e2e8f0">${lang}</text>

  <text x="165" y="242" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="#cbd5e1">★ ${stars}</text>
  <text x="235" y="242" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="#cbd5e1">⑂ ${forks}</text>
  <text x="356" y="242" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#38bdf8">Open Repo →</text>
</svg>`;
}

async function main() {
  const user = await fetchJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await fetchJson(`https://api.github.com/users/${USERNAME}/repos?sort=pushed&per_page=20&type=owner`);

  const nonProfileRepos = repos.filter(r => r.name.toLowerCase() !== USERNAME.toLowerCase() && !r.fork);
  const latestRepo = nonProfileRepos[0] || repos[0];
  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  const langCounts = new Map();
  for (const r of repos) {
    if (r.language) {
      langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
    }
  }
  const topLanguages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([lang]) => lang);

  fs.mkdirSync("assets", { recursive: true });
  fs.writeFileSync(path.join("assets", "terminal-profile.svg"), renderTerminalSvg({ user, totalStars, topLanguages, latestRepo }));
  fs.writeFileSync(path.join("assets", "latest-project.svg"), renderLatestProjectSvg({ repo: latestRepo }));
  console.log(`Generated terminal-profile.svg and latest-project.svg (latest: ${latestRepo?.name})`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
