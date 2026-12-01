# forge-reveal

Part of [Interactive motion skills](../../README.md).

Forge any 3D model into view on the web — driven by scroll, alive under the cursor.

<img src="demo/preview.gif" width="480" alt="A heavy tracked excavator materializes across a glowing orange wireframe, spark cloud, and 90-degree CAD trace frontier onto a reflective dark studio floor">

- **Scroll the page** to sweep a molten wireframe, spark, and 90-degree CAD-trace frontier across the 3D object as it solidifies into ambient-occluded studio clay.
- **Move the cursor** over the model to sweep a live **3D section plane** — everything before the plane stays solid clay, while everything after it reveals glowing orangish internal wireframe geometry reflected in the studio floor.
- **Drag** to orbit and inspect the object from any angle at any stage of the build.
- **One HTML file** to open directly, plus a drop-in `<forge-reveal>` web component for your site. No server, no external dependencies.

**[Try the live demo](demo/demo.html)** (download and open, then scroll).

## Use it

### With an AI coding agent

Works with any agent that can read files and run a command: Claude Code, Codex, Antigravity, Cursor and others.

1. Clone the repository and give your agent this skill:

   ```
   git clone https://github.com/pparth230/Interactive-Motion-skills
   ```

   | agent | command |
   |---|---|
   | Claude Code | `cp -r Interactive-Motion-skills/skills/forge-reveal ~/.claude/skills/` |
   | Codex | `cp -r Interactive-Motion-skills/skills/forge-reveal ~/.codex/skills/` |
   | anything else | copy the folder into that agent's skills folder, or point the agent at `SKILL.md` |

2. Ask:

   > forge-reveal forklift.glb for my landing page

   or tell any agent directly:

   > Read SKILL.md in Interactive-Motion-skills/skills/forge-reveal and follow it.

### Without an agent (one command)

```
python scripts/forge_reveal.py forklift.glb --open
```

Needs only Python 3.9+. The first run creates a private environment in `~/.forge-reveal` (nothing installed system-wide). No 3D model handy? Try the built-in procedural forklift:

```
python scripts/forge_reveal.py --demo --open
```

## What you can give it

GLB, GLTF, OBJ, STL, PLY, 3MF. One model (scroll reveal + cursor X-ray probe) or several (adds model buttons). From Blender or FBX: export as GLB first.

## On the page

| | |
|---|---|
| Scroll (or drag the bottom progress bar) | sweep the forge frontier from 0% to 100% |
| Move the cursor over the object | slice with a live 3D section plane (solid before, glowing orange wireframe after) |
| Drag | turn the 3D object |
| Left / right arrow keys (when 2+ models) | switch model |

## Make it yours

Try any setting live in the address bar (`page.html?palette=plasma&direction=bottom-top`), on the `<forge-reveal>` tag, or bake it in with `--config '{"direction":"bottom-top"}'`.

| setting | default | |
|---|---|---|
| `drive` | `scroll` | `scroll`, `auto` (plays on its own), or `scrub` |
| `direction` | `front-back` | `front-back`, `back-front`, `left-right`, `bottom-top`, or degrees |
| `material` | `clay` | `clay` (studio monochrome) or `original` (mesh colours) |
| `yaw`, `tilt`, `scale` | `1.16`, `0.175`, `0.8` | camera turn, elevation, and size |
| `band` | `0.27` | width of the glowing wireframe & spark frontier |
| `bloom` | `0.95` | optical glow strength |
| `sparks`, `traces` | `1.0`, `1.0` | surface sparks and 90-degree CAD trace lines (`0` = off) |
| `floorReflect` | `0.72` | glossy studio floor reflection (`0` = off) |
| `hoverProbe` | `1.0` | cursor X-ray cutaway strength (`0` = off) |
| `ui` | `true` | `false` hides the bottom progress bar and buttons |

Palettes: `--palette ember` (molten orange on dark slate, default), `plasma` (electric blue), `gold`, `crimson`, `emerald`, `studio` (dark clay on bright floor), or custom `#hex` colours via `--background`, `--floor-color`, `--clay`, `--ember`, and `--trace`.

## Put it in your site

Copy `forge-reveal.js` and the `.fr` file from the generated `_embed` folder into your site, then place `<forge-reveal>` inside a tall scroll track so page scrolling drives the build from 0% to 100%:

```html
<script src="forge-reveal.js"></script>
<section style="height: 320vh; position: relative">
  <forge-reveal src="forklift.fr" drive="scroll" ui="false" style="position: sticky; top: 0; height: 100vh"></forge-reveal>
</section>
```

Sync your own headings or callouts to the reveal:

```js
const fr = document.querySelector("forge-reveal");
fr.addEventListener("progress", e => {
  console.log("Reveal:", Math.round(e.detail.progress * 100) + "%");
});
// Or drive it manually: fr.seek(0.5), fr.play(), fr.pause()
```

For public websites, build with `--faces 22000` to keep the `.fr` bundle around 0.9 MB. Full React, Next.js, Astro, Vue, Svelte, and `<iframe>` instructions are in [SKILL.md](SKILL.md).

## Licence

MIT. See [LICENSE](../../LICENSE).
