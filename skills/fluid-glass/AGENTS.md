# fluid-glass

This folder is a skill: instructions plus scripts that build frosted optical glass cards and containers with real-time GPU fluid simulations at the bottom and any structured data or custom HTML on top.

If the user asks for a frosted glass card with liquid/fluid at the bottom, glassmorphism KPI/metric tile, interactive liquid Bento dashboard widget, or refractive frosted data container: read `SKILL.md` in this folder and follow it. It tells you what to ask first, the one command to run (`python scripts/fluid_glass.py ...`), how to inspect the verification stills across all 5 fluid modes, and how to wire `<fluid-glass>` into their website.

When changing the skill itself: `assets/fluid-glass.js` is the zero-dependency `<fluid-glass>` WebGL2 custom element (single shared WebGL2 context, `silk` / `ink` / `wave` / `ferro` / `caustic` solvers, Dual-Kawase progressive frost scatter pyramid, and Shadow DOM `<slot>`); `assets/viewer_template.html` is the standalone HTML shell; `scripts/build.py` bundles inline flags, `.json`, `.csv`, or `.html` inputs using only the Python 3.9+ standard library; `scripts/shots.py` captures headless Chrome/Edge verification stills; `scripts/fluid_glass.py` is the one-command CLI launcher. Keep `SKILL.md` and `README.md` in sync with any setting or fluid solver changes.
