# Interactive motion skills

This repository is a collection of skills. Each folder under `skills/` is one self-contained skill: a `SKILL.md`
with instructions, plus the scripts and assets it needs.

When the user asks for something a skill covers, read that skill's `SKILL.md` and follow it. Each one tells you
what to ask the user first, the one command to run, how to check the result, and how to put it into their website.

| skill | use it when the user wants |
|---|---|
| `skills/dither-morph` | a 3D model as halftone or dithered dots, dots that react to the cursor, or one model morphing into another |
| `skills/forge-reveal` | a scroll-driven or interactive 3D reveal, wireframe-to-solid scan, glowing ember/spark/CAD-trace build-up, or cursor X-ray cutaway |
| `skills/fluid-glass` | a frosted glass card, KPI/metric tile, Bento widget, or custom HTML container with live interactive GPU fluid simulations at the bottom |

Adding a skill: give it its own folder under `skills/` with a `SKILL.md` (name and description at the top), keep
it free of anything tied to one agent or one machine, and add a row here and in `README.md`.
