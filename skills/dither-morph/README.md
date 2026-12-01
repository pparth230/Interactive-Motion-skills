# dither-morph

Part of [Interactive motion skills](../../README.md).

Turn any 3D model into an interactive halftone for the web.

<img src="demo/preview.gif" width="480" alt="A marble bust made of halftone dots rearranges itself into an old computer, then a robot arm">

- The model is drawn as a grid of round dots. **Dot size is the light and shade**, like a printed halftone.
- Move the cursor over it and the dots **push apart**.
- Switch model and the shape **rearranges itself** into the next one.
- The result is **one HTML file**. No server, no build step, no internet. Double-click it, or drop it in a site.

**[Try the live demo](demo/demo.html)** (download and open, or view it on the project's GitHub Pages).

## Use it

### With an AI coding agent

Works with any agent that can read files and run a command: Claude Code, Codex, Antigravity, Cursor and others.
The skill is a plain folder with a `SKILL.md` in it, the format these tools share.

1. Get the collection and give your agent this skill:

   ```
   git clone https://github.com/pparth230/Interactive-Motion-skills
   ```

   | agent | command |
   |---|---|
   | Claude Code | `cp -r Interactive-Motion-skills/skills/dither-morph ~/.claude/skills/` |
   | Codex | `cp -r Interactive-Motion-skills/skills/dither-morph ~/.codex/skills/` |
   | anything else | copy the folder into that agent's skills folder, or leave it where it is (see below) |

2. Ask:

   > dither-morph keyboard.glb and mouse.glb

   or just say **"dither-morph"** and the agent will ask you what it needs: which models, what the buttons should
   say, the colours, and whether it is for your own screen or a website.

No skills folder, or not sure where it is? Leave it where you cloned it and tell your agent:

> Read SKILL.md in Interactive-Motion-skills/skills/dither-morph and follow it. I want to turn my 3D models into a
> halftone page.

That works in any agent, including ones with no skill system at all.

The agent builds the page, checks it, and opens it. Ask for changes in plain words: finer dots, lighter, slower,
a 45 degree grid, light on dark, no buttons.

### Without an agent (one command)

```
python scripts/dither_morph.py keyboard.glb mouse.glb --open
```

Needs Python 3.9 or newer and nothing else. The first run sets up its own private environment in
`~/.dither-morph` (about a minute); nothing is installed system-wide. No models to hand? Try:

```
python scripts/dither_morph.py --demo --open
```

## What you can give it

GLB, GLTF, OBJ, STL, PLY, 3MF. One model (hover only) or several (they morph into each other, with buttons).
From Blender or FBX: export as GLB first.

## On the page

| | |
|---|---|
| Move the cursor over the model | dots push apart |
| Drag | turn the model |
| Buttons, or left / right arrow keys | change model |
| Repel size slider | size of the pushed patch |

## Make it yours

Add any of these to the page address to try them (`page.html?pitch=4&angle=45`), or bake them in with
`--config '{"pitch":4,"angle":45}'`.

| setting | default | |
|---|---|---|
| `pitch` | 5 | distance between dots, in pixels |
| `angle` | 0 | grid angle; 45 is the classic print look |
| `gamma` | 1.5 | higher = lighter picture |
| `scale` | 0.9 | model size |
| `spin` | 0.14 | turning speed; 0 = still |
| `hoverRadius`, `hoverPush` | 0.09, 0.4 | size and strength of the push |
| `morphSeconds` | 2.6 | length of a change |
| `autoCycle` | 0 | seconds between automatic changes |
| `ui` | true | `false` hides buttons and slider, for embedding |

Colours: `--palette ink` (black on white), `sepia`, `paper` (light on dark), `pink`, `teal`, `night`, `amber`,
or your own with `--background`, `--ramp` and `--accent`. The full list of settings is in [SKILL.md](SKILL.md).

## Put it in your site

Every build gives you two things: a standalone page to look at, and an **embed folder** for placing the object
inside a page you already have. If you use an AI agent, point it at your site's folder and say where the object
should go; the skill tells it how to wire it into plain HTML, React, Next.js, Astro, Svelte, Vue and others.

By hand, copy `dither-morph.js` and the `.dm` file from the embed folder into your site, then:

```html
<script src="dither-morph.js"></script>
<dither-morph src="objects.dm" style="height: 70vh" background="transparent"></dither-morph>
```

Size it with CSS like an image. Settings go on the tag: `pitch="4" angle="45" ui="false" auto-cycle="6"`.

Drive it from your own page:

```js
const dm = document.querySelector("dither-morph");
dm.show("Robot");            // or dm.next(), dm.prev()
dm.addEventListener("change", e => console.log(e.detail.label));
```

On a site builder with no file access (Webflow, Framer, Wix, Squarespace), host the standalone page anywhere and
frame it:

```html
<iframe src="https://your-host/objects.html?ui=false" style="border:0;width:100%;height:70vh"></iframe>
```

For a public page, build with `--points 60000` to keep the data near 0.7 MB per model.

## Good to know

- Colours come from the palette. A model's own texture only contributes light and dark.
- During a change the dots stay on their grid and grow and shrink; they do not fly across the screen.
- Detail smaller than two or three dots is lost. Use a smaller `pitch` or a larger `scale`.
- Needs a browser with WebGL2 (all current ones).

## How it works

Each model is sampled into the same number of evenly spread surface points, stored in the same spatial order, so
point *i* of one model has a natural partner in every other model. Each frame the page draws that point cloud, lit,
into a small hidden picture, then draws a grid of round dots whose sizes follow it. The cursor shifts the dots
through a soft lens. A change of model moves every point to its partner along a curved, staggered path.

## Licence

MIT. See [LICENSE](LICENSE).
