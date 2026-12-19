#!/usr/bin/env python3
"""Inject subtle CSS animations into github-profile-summary-cards SVGs."""

import glob
import os
import re

ANIMATION_CSS = """
/* gpsc-subtle-anim */
@keyframes gpscFadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes gpscReveal {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
@keyframes gpscPulse {
  0%, 100% { opacity: 0.9; }
  50% { opacity: 1; }
}
.gpsc-item {
  opacity: 0;
  animation: gpscFadeIn 0.55s ease-out forwards;
  animation-delay: calc(var(--gpsc-i, 0) * 90ms);
}
.gpsc-reveal {
  transform-box: fill-box;
  transform-origin: left center;
  animation: gpscReveal 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.gpsc-chart {
  animation: gpscPulse 4s ease-in-out infinite;
}
"""


def inject(path: str) -> bool:
    with open(path, "r", encoding="utf-8") as f:
        svg = f.read()
    if "/* gpsc-subtle-anim */" in svg:
        return False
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
