import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";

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
  Kotlin: "#38bdf8",
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Java: "#b07219",
  Python: "#3572A5",
  Rust: "#dea584",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#38bdf8",
};

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

async function generateBinaryAvatarRows(avatarUrl, cols = 28, rows = 18) {
  if (!avatarUrl) return [];
  const separator = avatarUrl.includes("?") ? "&" : "?";
  const res = await fetch(`${avatarUrl}${separator}s=64`, {
    headers: { "User-Agent": "rgsekai-profile-generator" },
  });
  if (!res.ok) return [];

  const buf = Buffer.from(await res.arrayBuffer());
  const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50;

  let width;
  let height;
  let data;

  if (isPng) {
    const decoded = PNG.sync.read(buf);
    width = decoded.width;
    height = decoded.height;
    data = decoded.data;
  } else {
    const decoded = jpeg.decode(buf, { useTArray: true });
    width = decoded.width;
    height = decoded.height;
    data = decoded.data;
  }

  const lines = [];
  for (let r = 0; r < rows; r++) {
    const y = Math.min(height - 1, Math.floor(((r + 0.5) / rows) * height));
    const segments = [];
    for (let c = 0; c < cols; c++) {
      const x = Math.min(width - 1, Math.floor(((c + 0.5) / cols) * width));
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3] / 255;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) * alpha;

      // Circular mask for GitHub avatar look
      const nx = (c + 0.5) / cols - 0.5;
      const ny = (r + 0.5) / rows - 0.5;
      if (nx * nx + ny * ny > 0.24) {
        segments.push({ ch: " ", color: "#0b101b" });
      } else if (lum > 180) {
        segments.push({ ch: "1", color: "#38bdf8" });
      } else if (lum > 110) {
        segments.push({ ch: "1", color: "#1db954" });
      } else if (lum > 55) {
        segments.push({ ch: "0", color: "#22c55e" });
      } else {
        segments.push({ ch: "0", color: "#1e293b" });
      }
    }
    lines.push(segments);
  }
  return lines;
}

function renderTerminalSvg({ user, totalStars, topLanguages, latestRepo, avatarRows }) {
  const login = escapeXml(user.login || USERNAME);
  const name = escapeXml(user.name || "Rinku");
  const repos = user.public_repos ?? 0;
  const followers = user.followers ?? 0;
  const langs = escapeXml(topLanguages.slice(0, 3).join(", ") || "Kotlin, JS");
  const focus = escapeXml(latestRepo?.name || "sekai-tune");

  const rainColumns = [
    { x: 26, dur: 2.6, delay: 0.0, opacity: 0.30, color: "#1db954", bits: "101101001101" },
    { x: 48, dur: 3.4, delay: 0.9, opacity: 0.22, color: "#38bdf8", bits: "011010110010" },
    { x: 70, dur: 2.9, delay: 0.4, opacity: 0.26, color: "#1db954", bits: "110010101101" },
    { x: 92, dur: 3.8, delay: 1.5, opacity: 0.20, color: "#22c55e", bits: "001101011001" },
    { x: 114, dur: 2.5, delay: 0.7, opacity: 0.25, color: "#38bdf8", bits: "101011001011" },
    { x: 136, dur: 3.2, delay: 1.8, opacity: 0.22, color: "#1db954", bits: "010110100110" },
    { x: 158, dur: 2.8, delay: 0.2, opacity: 0.24, color: "#22c55e", bits: "110100110101" },
    { x: 180, dur: 3.6, delay: 1.1, opacity: 0.20, color: "#38bdf8", bits: "001011011010" },
    { x: 202, dur: 2.7, delay: 1.6, opacity: 0.26, color: "#1db954", bits: "100110101100" },
    { x: 224, dur: 3.3, delay: 0.5, opacity: 0.22, color: "#22c55e", bits: "011001011011" },
    { x: 246, dur: 2.9, delay: 1.3, opacity: 0.28, color: "#38bdf8", bits: "110101001010" },
    { x: 268, dur: 3.5, delay: 0.8, opacity: 0.24, color: "#1db954", bits: "010011010110" },
  ];

  const binaryRainSvg = rainColumns
    .map(col => {
      const bitNodes = col.bits
        .split("")
        .map((bit, idx) => `<text x="${col.x}" y="${idx * 18}" font-family="'SFMono-Regular', Consolas, monospace" font-size="11" font-weight="700" fill="${col.color}" opacity="${col.opacity}">${bit}</text>`)
        .join("");
      return `<g>${bitNodes}<animateTransform attributeName="transform" type="translate" from="0 -180" to="0 310" dur="${col.dur}s" begin="-${col.delay}s" repeatCount="indefinite"/></g>`;
    })
    .join("\n    ");

  const avatarSvg = avatarRows
    .map((row, rowIdx) => {
      const tspans = row
        .map(cell => `<tspan fill="${cell.color}">${cell.ch === " " ? "&#160;" : cell.ch}</tspan>`)
        .join("");
      return `<text x="24" y="${66 + rowIdx * 12.2}" font-family="'SFMono-Regular', Consolas, monospace" font-size="11" font-weight="700" letter-spacing="1.2">${tspans}</text>`;
    })
    .join("\n  ");

  const infoX = 316;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="304" viewBox="0 0 840 304" role="img" aria-label="Dynamic Terminal Profile for ${login}">
  <defs>
    <linearGradient id="termBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b101b"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
    <clipPath id="rainClip">
      <rect x="12" y="38" width="276" height="258" rx="8"/>
    </clipPath>
  </defs>

  <rect x="0.5" y="0.5" width="839" height="303" rx="14" fill="url(#termBg)" stroke="#30363d" stroke-width="1"/>
  <!-- Title bar -->
  <path d="M1 14.5 A13.5 13.5 0 0 1 14.5 1 H825.5 A13.5 13.5 0 0 1 839 14.5 V34 H1 Z" fill="#161b22"/>
  <line x1="1" y1="34" x2="839" y2="34" stroke="#30363d" stroke-width="1"/>
  <circle cx="20" cy="17.5" r="5.5" fill="#ff5f56"/>
  <circle cx="38" cy="17.5" r="5.5" fill="#ffbd2e"/>
  <circle cx="56" cy="17.5" r="5.5" fill="#27c93f"/>
  <text x="420" y="21.5" text-anchor="middle" font-family="'SFMono-Regular', Consolas, monospace" font-size="12" fill="#8b949e">${login}@github: ~</text>

  <!-- Left: Falling Binary Rain + Binary Avatar -->
  <g clip-path="url(#rainClip)">
    ${binaryRainSvg}
  </g>
  ${avatarSvg}

  <!-- Vertical divider -->
  <line x1="294" y1="52" x2="294" y2="282" stroke="#21262d" stroke-width="1"/>

  <!-- Right: Live Profile Info -->
  <text x="${infoX}" y="118" font-family="'SFMono-Regular', Consolas, monospace" font-size="14" fill="#38bdf8">user<tspan fill="#64748b">      :</tspan> <tspan fill="#f8fafc">${name} (@${login})</tspan></text>
  <text x="${infoX}" y="150" font-family="'SFMono-Regular', Consolas, monospace" font-size="14" fill="#38bdf8">languages<tspan fill="#64748b"> :</tspan> <tspan fill="#f8fafc">${langs}</tspan></text>
  <text x="${infoX}" y="182" font-family="'SFMono-Regular', Consolas, monospace" font-size="14" fill="#38bdf8">motto<tspan fill="#64748b">     :</tspan> <tspan fill="#1db954">"Code for fun || Build for all"</tspan></text>

  <!-- Blinking cursor -->
  <text x="${infoX}" y="224" font-family="'SFMono-Regular', Consolas, monospace" font-size="15" fill="#1db954">❯ <tspan fill="#e2e8f0">_</tspan>
    <animate attributeName="opacity" values="1;0.2;1" dur="1.1s" repeatCount="indefinite"/>
  </text>
</svg>`;
}

function renderLatestProjectSvg({ repo }) {
  const name = escapeXml(repo?.name || "sekai-tune");
  const descLines = wrapText(
    repo?.description || "Open-source, privacy-focused YouTube Music client for Android.",
    96,
    2,
  ).map(escapeXml);
  const lang = escapeXml(repo?.language || "Kotlin");
  const langColor = LANG_COLORS[repo?.language] || "#A97BFF";
  const stars = repo?.stargazers_count ?? 0;
  const forks = repo?.forks_count ?? 0;
  const updated = escapeXml(formatRelativeDate(repo?.pushed_at));

  const descSvg = descLines
    .map((line, idx) => `<text x="28" y="${96 + idx * 20}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13.5" fill="#94a3b8">${line}</text>`)
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="156" viewBox="0 0 840 156" role="img" aria-label="Latest Project: ${name}">
  <defs>
    <linearGradient id="projBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b111a"/>
      <stop offset="100%" stop-color="#131d2c"/>
    </linearGradient>
    <radialGradient id="projGlow" cx="92%" cy="20%" r="48%">
      <stop offset="0%" stop-color="#1db954" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#1db954" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="projGlowLeft" cx="8%" cy="85%" r="42%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect x="0.5" y="0.5" width="839" height="155" rx="14" fill="url(#projBg)" stroke="#263547" stroke-width="1"/>
  <rect x="0.5" y="0.5" width="839" height="155" rx="14" fill="url(#projGlow)"/>
  <rect x="0.5" y="0.5" width="839" height="155" rx="14" fill="url(#projGlowLeft)"/>

  <!-- Top row: badge + stats -->
  <circle cx="34" cy="30" r="4.5" fill="#1db954">
    <animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite"/>
  </circle>
  <text x="46" y="34" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="1" fill="#1db954">CURRENTLY WORKING ON</text>

  <circle cx="510" cy="30" r="5" fill="${langColor}"/>
  <text x="522" y="34" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12.5" font-weight="600" fill="#e2e8f0">${lang}</text>
  <text x="595" y="34" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12.5" fill="#cbd5e1">★ ${stars}</text>
  <text x="655" y="34" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12.5" fill="#cbd5e1">⑂ ${forks}</text>
  <text x="812" y="34" text-anchor="end" font-family="'SFMono-Regular', Consolas, monospace" font-size="11.5" fill="#64748b">pushed ${updated}</text>

  <line x1="28" y1="46" x2="812" y2="46" stroke="#21262d" stroke-width="1"/>

  <!-- Repo Title -->
  <text x="28" y="74" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="21" font-weight="800" fill="#f8fafc">${name}</text>

  <!-- Description -->
  ${descSvg}
</svg>`;
}

async function main() {
  const user = await fetchJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await fetchJson(`https://api.github.com/users/${USERNAME}/repos?sort=pushed&per_page=20&type=owner`);

  const nonProfileRepos = repos.filter(r => r.name.toLowerCase() !== USERNAME.toLowerCase() && !r.fork);
  const latestRepo = nonProfileRepos[0] || repos[0];
  const topRepo = [...nonProfileRepos].sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))[0] || latestRepo;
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

  const avatarRows = await generateBinaryAvatarRows(user.avatar_url);

  fs.mkdirSync("assets", { recursive: true });
  fs.writeFileSync(path.join("assets", "terminal-profile.svg"), renderTerminalSvg({ user, totalStars, topLanguages, latestRepo, avatarRows }));
  fs.writeFileSync(path.join("assets", "latest-project.svg"), renderLatestProjectSvg({ repo: latestRepo }));

  const readmePath = "README.md";
  if (fs.existsSync(readmePath) && latestRepo?.html_url) {
    let readme = fs.readFileSync(readmePath, "utf8");
    const stamp = Date.now();
    readme = readme.replace(
      /<!-- LATEST_PROJECT_START -->[\s\S]*?<!-- LATEST_PROJECT_END -->/,
      `<!-- LATEST_PROJECT_START -->\n  <a href="${latestRepo.html_url}">\n    <img src="assets/latest-project.svg?v=${stamp}" width="100%" alt="Currently Working On" />\n  </a>\n  <!-- LATEST_PROJECT_END -->`,
    );
    if (topRepo?.name && topRepo?.html_url) {
      const badgeLabel = encodeURIComponent(topRepo.name.replace(/-/g, " ").toUpperCase());
      readme = readme.replace(
        /<!-- CREATOR_BADGE_START -->[\s\S]*?<!-- CREATOR_BADGE_END -->/,
        `<!-- CREATOR_BADGE_START -->\n  <a href="${topRepo.html_url}"><img src="https://img.shields.io/badge/CREATOR_OF-${badgeLabel}-0284c7?style=for-the-badge&logo=github&logoColor=white" alt="${escapeXml(topRepo.name)}" /></a>\n  <!-- CREATOR_BADGE_END -->`,
      );
    }
    fs.writeFileSync(readmePath, readme);
  }
  console.log(`Generated binary terminal-profile.svg (${avatarRows.length} rows) and wide latest-project.svg (latest: ${latestRepo?.name})`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
