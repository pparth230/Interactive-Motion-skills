# dither-morph

This folder is a skill: instructions plus scripts that turn 3D models into an interactive halftone web page.

If the user asks for a halftone, dithered-dot or point-cloud version of a 3D model, or a model-to-model dot morph:
read `SKILL.md` in this folder and follow it. It tells you what to ask the user first, the one command to run
(`python scripts/dither_morph.py ...`), how to check the result, and which settings to change.

The skill also covers putting the result into the user's existing website (plain HTML, React, Next.js and
others); see "Put it in their site" in `SKILL.md`.

When changing the skill itself: `scripts/build.py` samples the meshes, `assets/dither-morph.js` is the viewer
(a `<dither-morph>` element), `assets/viewer_template.html` is the standalone page that wraps it,
`scripts/shots.py` takes check pictures, `scripts/dither_morph.py` is the launcher that ties them together.
Keep `SKILL.md` and `README.md` in step with any change to settings or behaviour.
