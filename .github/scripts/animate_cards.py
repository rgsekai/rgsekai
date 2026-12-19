#!/usr/bin/env python3
"""Inject custom per-card SVG animations with staggered hold durations (10s, 20s, 30s, 40s, 50s)."""

import glob
import os
import re

MARKER_START = "/* gpsc-subtle-anim */"
MARKER_END = "/* /gpsc-subtle-anim */"


def strip_previous(svg: str) -> str:
    svg = re.sub(
        r"\n?/\* gpsc-subtle-anim \*/[\s\S]*?(?:/\* /gpsc-subtle-anim \*/\n?|(?=</style>))",
        "",
        svg,
    )
    svg = re.sub(r'<mask id="gpsc-donut-mask">[\s\S]*?</mask>', "", svg)
    svg = re.sub(r' mask="url\(#gpsc-donut-mask\)"', "", svg)
    svg = re.sub(r'<text[^>]*class="st_num_[^"]*"[^>]*>[\s\S]*?</text>', "", svg)
    return svg


def inject_css(svg: str, css: str) -> str:
    block = f"\n{MARKER_START}\n{css.strip()}\n{MARKER_END}\n"
    updated, count = re.subn(r"</style>", block + "</style>", svg, count=1)
    if count == 0:
        updated, _ = re.subn(r"(<svg[^>]*>)", rf"\1<style>{block}</style>", svg, count=1)
    return updated


def animate_wave(svg: str) -> str:
    # 14s total: 0..2s draw (14.3%), 2..12s hold 10s (85.7%), 12..14s smooth recede
    css = """
@keyframes gpscWaveReveal {
  0% { transform: scaleX(0); opacity: 0.4; }
  14.3% { transform: scaleX(1); opacity: 1; }
  85.7% { transform: scaleX(1); opacity: 1; }
  100% { transform: scaleX(0); opacity: 0.4; }
}
.gpsc-reveal {
  transform-box: fill-box;
  transform-origin: left center;
  animation: gpscWaveReveal 14s ease-in-out infinite;
}
"""
    return inject_css(svg, css)


def animate_donut(svg: str, hold_seconds: int) -> str:
    total = hold_seconds + 4
    up_pct = round(200.0 / total, 2)
    hold_pct = round(100.0 - up_pct, 2)
    css = f"""
@keyframes gpscDonutFill {{
  0% {{ stroke-dashoffset: 300; }}
  {up_pct}% {{ stroke-dashoffset: 0; }}
  {hold_pct}% {{ stroke-dashoffset: 0; }}
  100% {{ stroke-dashoffset: 300; }}
}}
.gpsc-donut-ring {{
  animation: gpscDonutFill {total}s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}}
"""
    mask_def = (
        '<mask id="gpsc-donut-mask">'
        '<circle cx="0" cy="0" r="47.5" fill="none" stroke="white" stroke-width="28" '
        'stroke-dasharray="300" transform="rotate(-90)" class="gpsc-donut-ring"/>'
        "</mask>"
    )
    svg = svg.replace(
        '<g transform="translate( 230, 80 )">',
        f'<g transform="translate( 230, 80 )">{mask_def}<g mask="url(#gpsc-donut-mask)">',
        1,
    )
    svg = svg.replace("</g></g></g></svg>", "</g></g></g></g></svg>", 1)
    return inject_css(svg, css)


def animate_stats(svg: str, hold_seconds: int = 40) -> str:
    total = hold_seconds + 4
    up_pct = 200.0 / total  # ~4.55%
    hold_pct = 100.0 - up_pct  # ~95.45%

    css = f"""
@keyframes gpscOctoPulse {{
  0%, 100% {{ opacity: 0.85; transform: scale(1); }}
  50% {{ opacity: 1; transform: scale(1.03); }}
}}
"""
    counter_idx = 0

    def replace_stat_num(m: re.Match) -> str:
        nonlocal css, counter_idx
        attrs_before = re.sub(r'(?<![\w-])class="[^"]*"', "", m.group(1)).strip()
        num_str = m.group(2).strip()
        if not num_str.isdigit():
            return m.group(0)
        target = int(num_str)
        steps = min(8, max(2, target))
        vals = []
        for i in range(steps + 1):
            v = round(target * i / steps)
            if not vals or vals[-1] != v:
                vals.append(v)
        n = len(vals)
        out = []
        prefix = f"st_num_{counter_idx}"
        counter_idx += 1
        for idx, val in enumerate(vals):
            cls = f"{prefix}_{idx}"
            if idx < n - 1:
                s_pct = round(up_pct * idx / (n - 1), 2)
                e_pct = round(up_pct * (idx + 1) / (n - 1), 2)
                s1 = max(0.0, round(s_pct - 0.01, 2))
                e1 = round(e_pct + 0.01, 2)
                css += f"""
@keyframes {cls} {{
  0%, {s1}% {{ opacity: 0; }}
  {s_pct}%, {e_pct}% {{ opacity: 1; }}
  {e1}%, 100% {{ opacity: 0; }}
}}
.{cls} {{ opacity: 0; animation: {cls} {total}s linear infinite; }}
"""
            else:
                s_pct = round(up_pct * (n - 2) / (n - 1), 2)
                s1 = max(0.0, round(s_pct - 0.01, 2))
                css += f"""
@keyframes {cls} {{
  0%, {s1}% {{ opacity: 0; }}
  {up_pct:.2f}%, {hold_pct:.2f}% {{ opacity: 1; }}
  99%, 100% {{ opacity: 0; }}
}}
.{cls} {{ opacity: 0; animation: {cls} {total}s linear infinite; }}
"""
            out.append(f'<text {attrs_before} class="{cls}">{val}</text>')
        return "".join(out)

    svg = re.sub(
        r'<text\s+(x="130"[^>]*)>\s*(\d+)\s*</text>',
        replace_stat_num,
        svg,
    )
    return inject_css(svg, css)


def animate_bars(svg: str, hold_seconds: int = 50) -> str:
    # 56s total: 0..3% (1.7s) grow, 3..92.3% (50s) hold, 92.3..95.5% (1.8s) shrink down, 95.5..100% pause
    css = """
@keyframes gpscBarWave {
  0% { transform: scaleY(0); opacity: 0.5; }
  3% { transform: scaleY(1); opacity: 1; }
  92.3% { transform: scaleY(1); opacity: 1; }
  95.5% { transform: scaleY(0); opacity: 0.5; }
  100% { transform: scaleY(0); opacity: 0.5; }
}
.bar {
  transform-box: fill-box;
  transform-origin: center bottom;
  animation: gpscBarWave 56s ease-in-out infinite;
  animation-delay: calc(var(--gpsc-i, 0) * 120ms);
}
"""
    return inject_css(svg, css)


def process_file(path: str) -> bool:
    name = os.path.basename(path)
    with open(path, "r", encoding="utf-8") as f:
        orig = f.read()
    svg = strip_previous(orig)
    if name.startswith("0-"):
        updated = animate_wave(svg)
    elif name.startswith("1-"):
        updated = animate_donut(svg, hold_seconds=20)
    elif name.startswith("2-"):
        updated = animate_donut(svg, hold_seconds=30)
    elif name.startswith("3-"):
        updated = animate_stats(svg, hold_seconds=40)
    elif name.startswith("4-"):
        updated = animate_bars(svg, hold_seconds=50)
    else:
        return False

    if updated != orig:
        with open(path, "w", encoding="utf-8") as f:
            f.write(updated)
        return True
    return False


def main() -> None:
    pattern = os.path.join("profile-summary-card-output", "**", "*.svg")
    changed = 0
    for svg_path in sorted(glob.glob(pattern, recursive=True)):
        if process_file(svg_path):
            changed += 1
    print(f"Animated {changed} SVG(s).")


if __name__ == "__main__":
    main()
