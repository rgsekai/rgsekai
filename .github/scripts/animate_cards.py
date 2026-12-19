#!/usr/bin/env python3
"""Inject slow, continuous subtle CSS animations into github-profile-summary-cards SVGs."""

import glob
import os
import re

MARKER_START = "/* gpsc-subtle-anim */"
MARKER_END = "/* /gpsc-subtle-anim */"

ANIMATION_CSS = f"""
{MARKER_START}
@keyframes gpscItemPulse {{
  0%, 100% {{ opacity: 0.78; }}
  50% {{ opacity: 1; }}
}}
@keyframes gpscChartBreath {{
  0%, 100% {{ opacity: 0.75; transform: scaleY(0.96); }}
  50% {{ opacity: 1; transform: scaleY(1); }}
}}
@keyframes gpscReveal {{
  0% {{ transform: scaleX(0.05); opacity: 0.5; }}
  35%, 85% {{ transform: scaleX(1); opacity: 1; }}
  100% {{ transform: scaleX(0.05); opacity: 0.5; }}
}}
.gpsc-item {{
  animation: gpscItemPulse 6s ease-in-out infinite;
  animation-delay: calc(var(--gpsc-i, 0) * 350ms);
}}
.gpsc-reveal {{
  transform-box: fill-box;
  transform-origin: left center;
  animation: gpscReveal 9s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}}
.gpsc-chart {{
  transform-box: fill-box;
  transform-origin: center bottom;
  animation: gpscChartBreath 5.5s ease-in-out infinite;
}}
{MARKER_END}
"""


def inject(path: str) -> bool:
    with open(path, "r", encoding="utf-8") as f:
        svg = f.read()
    svg = re.sub(
        r"\n?/\* gpsc-subtle-anim \*/[\s\S]*?(?:/\* /gpsc-subtle-anim \*/\n?|(?=</style>))",
        "",
        svg,
    )
    updated, count = re.subn(r"</style>", ANIMATION_CSS + "</style>", svg, count=1)
    if count == 0:
        updated, count = re.subn(
            r"(<svg[^>]*>)", rf"\1<style>{ANIMATION_CSS}</style>", svg, count=1
        )
    if count > 0:
        with open(path, "w", encoding="utf-8") as f:
            f.write(updated)
        return True
    return False


def main() -> None:
    pattern = os.path.join("profile-summary-card-output", "**", "*.svg")
    changed = 0
    for svg_path in sorted(glob.glob(pattern, recursive=True)):
        if inject(svg_path):
            changed += 1
    print(f"Animated {changed} SVG(s).")


if __name__ == "__main__":
    main()
