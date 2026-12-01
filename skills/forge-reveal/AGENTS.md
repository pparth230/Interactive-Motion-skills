# forge-reveal

This folder is a skill: instructions plus scripts that turn 3D models into an interactive scroll-driven wireframe, spark, and CAD-trace reveal for the web.

If the user asks for a 3D reveal animation, scroll-driven 3D build-up, wireframe-to-solid scan, laser/ember/CAD trace materialization, or interactive scrollytelling 3D hero: read `SKILL.md` in this folder and follow it. It tells you what to ask first, the one command to run (`python scripts/forge_reveal.py ...`), how to inspect the check pictures, and how to wire the `<forge-reveal>` element into their website.

When changing the skill itself: `scripts/build.py` prepares meshes, bakes voxel-cone ambient occlusion, and generates wireframe, spark, and 3D Manhattan CAD trace buffers; `assets/forge-reveal.js` is the WebGL2 HDR `<forge-reveal>` custom element; `assets/viewer_template.html` is the scroll-pinned standalone wrapper; `scripts/shots.py` renders verification stills (`22%`, `48%`, `76%`, `100%`, and `hover_probe`); `scripts/forge_reveal.py` is the zero-setup launcher. Keep `SKILL.md` and `README.md` in sync with any setting or behaviour changes.
