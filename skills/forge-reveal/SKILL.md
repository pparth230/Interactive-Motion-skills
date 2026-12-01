---
name: forge-reveal
description: Turn any 3D model (GLB, GLTF, OBJ, STL, PLY, 3MF) into an interactive scroll-driven reveal animation for the web — the object materializes across a glowing incandescent wireframe, sintering spark cloud, and orthogonal 90-degree CAD trace frontier onto a sleek reflective studio floor, solidifying into crisp ambient-occluded clay (or its own colours). Driven by page scroll (or autoplay / scrub), with a live cursor 3D section plane that slices the solid asset to reveal glowing orangish internal wireframe geometry behind it, plus drag-to-orbit inspection. Output is one self-contained HTML file plus a drop-in <forge-reveal> web component. Use whenever the user wants a 3D scroll reveal, wireframe-to-solid build-up, section-plane cutaway, laser/ember/blueprint/CAD scan materialization, interactive product scroll hero, or scrollytelling 3D object reveal, even if they do not name this skill.
---

# Forge reveal: 3D models → scroll-driven wireframe & CAD-trace materialization

The user gives one or more 3D models. You deliver **one self-contained HTML file** (no server, no internet, opens
by double-click, embeds in a site as an iframe) plus a **drop-in `<forge-reveal>` web component** in which:

- **scrolling the page** sweeps a molten incandescent frontier across the 3D object, forging it from glowing
  structural wireframe, clustered surface sparks, and 90-degree architectural CAD trace hairlines into crisp,
  ambient-occluded studio clay on a glossy dark reflective floor,
- **moving the cursor** over the object places a live **3D section plane** at the pointer: everything before the
  plane stays solid clay, while everything after the plane reveals its glowing orangish inside wireframe, sparks,
  and CAD traces,
- **dragging** turns the 3D object so it can be inspected from any angle at any point in the reveal.

## First, ask

Start every job with a short intake, so the person knows what to supply and does not have to guess what is
possible. Ask **once, in one round**, before building.

How to ask:

- Ask only what the request has not already answered. If they wrote "forge-reveal forklift.glb, scroll-driven,
  blue plasma glow, for my Next.js hero", the model, drive, colour and destination are settled; ask only what is
  left, or nothing.
- If your environment gives you a way to put multiple-choice questions to the user, use it so they can click
  answers; otherwise ask in plain text as a short numbered list. Put the usual choice first and mark it as the
  default.
- At most four questions. Everything else has strong defaults and is easier to adjust after seeing the first build.
- Plain words, no internal setting names.
- If they say "just make it" or do not answer, use the defaults and build.

The questions, in this order of importance:

1. **Models.** "Which 3D model should I reveal? Give me the file or folder (GLB, GLTF, OBJ, STL, PLY or 3MF)."
   If there are model files in the working folder, list them and ask which. Two or more models are also fine (adds
   switcher buttons). If they have none: offer the built-in demo (`--demo`) so they can try the effect right away.
   If they only have a 2D picture: this skill needs a 3D mesh — use an image-to-3D model first if available on the
   machine, or say plainly that a mesh is needed.
2. **How it is driven.** "Should the reveal be driven by **scrolling the page** (default), **play automatically**
   on a loop, or wait to be **scrubbed** by hand / code?"
3. **Look and glow colour.** "Classic molten **ember orange** on a dark reflective studio floor (default), electric
   **plasma blue**, **gold**, **crimson**, **emerald**, or **light studio** (dark clay on a bright floor)?" Mention
   they can also keep the model's own surface colours instead of monochrome clay.
4. **Where it will live.** "Is this a standalone page to open and try, or should I wire it into your website? If a
   site, point me at the folder and say where on the page the scroll section should go." Into a site: build lighter
   (`--faces 24000`) and follow *Put it in their site* below.

Do not ask about frontier width, bloom, camera yaw, spark count or trace density up front. After the first build,
tell them in one or two lines what they can ask for in plain words (a different camera angle, vertical bottom-to-top
build instead of front-to-back, stronger or softer glow, original textures instead of white clay, no floor for
transparent page backgrounds).

Then say back, in one line, what you are about to build ("Forklift, scroll-driven ember reveal on dark studio
floor: building now"), and build.

## One command

This skill works in any coding agent that can read files and run a shell command; `<this skill's folder>` below is
wherever this `SKILL.md` lives.

```
python <this skill's folder>/scripts/forge_reveal.py forklift.glb --open
```

That is the whole job. It needs only Python 3.9+. On first run it sets up its own private environment in
`~/.forge-reveal/venv` and installs `numpy`, `scipy`, `trimesh` and `pillow` there (or reuses `~/.dither-morph/venv`
if already present); nothing is installed system-wide. It builds `./forge-reveal/<name>.html`, an embed folder
`<name>_embed/` beside it, and five check pictures (`<name>_shots/`) if Chrome or Edge is installed. `--open` opens
the page in the browser ready to scroll.

- No model to hand? `forge_reveal.py --demo --open` builds a procedural industrial forklift so the user can test
  scroll and hover immediately.
- Button labels (when given multiple models) come from file names, or write `Label=path`.
- `.fbx` and `.blend` are not read directly; export as GLB first (or convert with Blender CLI if installed).

Options (all optional):

| option | what it does |
|---|---|
| `--out page.html` | where to write the standalone page. |
| `--faces 48000` | triangle budget per model (about 2 MB per model at 48000; use `22000` for public web pages and phones, about 0.9 MB). |
| `--palette ember` | `ember` (molten orange on dark slate floor, default), `plasma` (electric blue), `gold`, `crimson`, `emerald`, `studio` (dark clay on light floor). |
| `--background --floor-color --clay --ember --trace` | custom `#hex` colours (`--background transparent` removes the backdrop and studio floor so it floats over your page). |
| `--zup Label …` | models whose file is Z-up (most STL and CAD exports; GLB is Y-up and needs nothing). `all` for every model. |
| `--turn Label=deg …` | rotate a model around the vertical axis at build time (e.g. `Car=90` or `all=180`) so its front faces forward (`+Z`). |
| `--config '{"direction":"bottom-top","yaw":0.9}'` | bake any viewer setting (table below) in as the default. |
| `--no-shots` | skip the check pictures. |

## Then look at it

Always inspect the check pictures (`<page>_shots/`: `reveal_22.png`, `reveal_48.png`, `reveal_76.png`,
`reveal_100.png`, and `hover_probe.png`) before telling the user it is done. Fix anything off, rebuild, and say
what stills cannot show: scroll feel, spring damping, and live spark shimmer have to be felt in the browser.

- *Upright and resting on the floor?* If the object lies on its side, rebuild with `--zup all` (or remove it).
  Check the glossy reflection directly underneath `reveal_100.png` — tires, feet or base should kiss the floor cleanly.
- *Facing and sweep direction.* Default camera (`yaw=1.16`) shows a front-left three-quarter hero view assuming the
  model's front faces `+Z`, sweeping front-to-back (`direction="front-back"`). If the reveal sweeps sideways or
  from the wrong end, turn the model (`--turn all=90` or `180`) or set `direction` (`bottom-top`, `left-right`,
  `back-front`).
- *Contrast and glow.* `reveal_22` and `reveal_48` should show crisp glowing structural lines and bright spark
  pockets surrounded by rich saturated ember bloom — not a blown-out white blob (lower `bloom` or `exposure` if so)
  and not faint (raise `bloom` or `band`).
- *Finished clay (`reveal_100`).* Crevices, wheel wells, and undersides should have deep sculptural ambient shadow,
  with delicate cooled CAD hairlines and tiny glowing pinprick tips around the silhouette, and **no** stray bloom
  halo on sunlit white clay.
- *Hover section plane (`hover_probe`).* Should slice cleanly across the model at the cursor plane — solid clay
  before the plane, glowing orangish internal wireframe and sparks throughout the rest of the model after the plane.

## Settings

Every setting can be tested live in the standalone page's address bar (`page.html?direction=bottom-top&palette=plasma`)
or passed as an HTML attribute on `<forge-reveal>`, and baked in with `--config`.

| setting | default | meaning |
|---|---|---|
| `drive` | `"scroll"` | `"scroll"` (driven by page scroll), `"auto"` (plays by itself), `"scrub"` (driven by the scrub bar or JS `.seek()`). |
| `direction` | `"front-back"` | sweep direction: `"front-back"`, `"back-front"`, `"left-right"`, `"right-left"`, `"bottom-top"`, `"top-bottom"`, or an angle in degrees. |
| `material` | `"clay"` | `"clay"` (monochrome architectural clay in the `clay` colour) or `"original"` (uses the mesh's own vertex/texture colours). |
| `yaw`, `tilt`, `scale` | 1.16, 0.175, 0.80 | starting horizontal angle (radians), elevation angle (radians), and framing size. Dragging always orbits. |
| `spin`, `parallax` | 0, 0.08 | idle turntable speed (rad/s); subtle camera shift as the cursor moves. |
| `band` | 0.27 | width of the active wireframe and spark frontier as a share of the model's length. |
| `bloom`, `exposure` | 0.95, 1.0 | strength of the optical HDR glow; overall filmic exposure. |
| `sparks`, `traces` | 1.0, 1.0 | intensity of surface sintering sparks and 90-degree Manhattan CAD trace hairlines (`0` turns either off). |
| `floorReflect` | 0.72 | gloss reflection strength on the studio floor (`0` hides the floor reflection). |
| `hoverProbe` | 1.0 | strength (`0` = off) of the cursor 3D section-plane cutaway. |
| `scrollPages` | 3.4 | height of the scroll track (in viewport heights) on the standalone page. |
| `duration`, `loop` | 4.6, true | reveal length in seconds and repeat behaviour when `drive="auto"`. |
| `smooth` | 0.14 | scroll smoothing time in seconds (gives scroll momentum and damps mouse-wheel steps). |
| `ui`, `start` | true, 0 | show the bottom progress scrub pill (and model buttons when 2+ models); starting model index. |

## Put it in their site

Every build outputs both:

- `<name>.html`: a standalone scroll-pinned page with viewer and models inside one file (for previewing, or for
  embedding via `<iframe>` on no-code site builders).
- `<name>_embed/`: `forge-reveal.js` (the WebGL2 custom element), `<name>.fr` (the compact binary mesh + AO +
  traces bundle), and `example.html` showing the sticky scrollytelling layout.

For a scroll-driven hero or product storytelling section, wrap `<forge-reveal>` in a tall container (`250vh–350vh`)
and make the element `position: sticky; top: 0; height: 100vh`:

```html
<script src="/forge-reveal/forge-reveal.js"></script>
<section style="height: 320vh; position: relative">
  <forge-reveal src="/forge-reveal/forklift.fr" drive="scroll" style="position: sticky; top: 0; height: 100vh"></forge-reveal>
</section>
```

As the visitor scrolls through that section, `<forge-reveal>` measures its parent track's scroll progress (`0 → 1`),
forges the 3D object smoothly from 0% to 100%, and then lets the rest of the page scroll on naturally. If placed
without a tall wrapper, it maps its own passage across the viewport to `0 → 1` (or set `drive="auto"` to play on
its own).

### Steps

1. **Inspect the user's site.** Check `package.json` (Next.js, Vite, React, Astro, SvelteKit, Vue, Nuxt) or static
   HTML structure.
2. **Build light for production.** Use `--faces 22000` (~0.9 MB `.fr` file).
3. **Copy `forge-reveal.js` and `<name>.fr` into the site's static assets folder:**
   - Next.js, Vite, React, Astro, Vue, Nuxt → `public/forge-reveal/` (referenced as `/forge-reveal/...`)
   - SvelteKit, Hugo → `static/forge-reveal/`
   - Plain HTML → alongside the page or `assets/forge-reveal/`
4. **Mount in their framework:**
   - *Plain HTML, Astro, Svelte, Vue:* use the `<script>` + `<forge-reveal>` snippet directly (`ui="false"` if the
     page has its own scroll typography overlaid on top).
   - *React / Next.js:* load the script in a client component:

     ```jsx
     "use client";
     import { useEffect } from "react";

     export default function ForgeRevealSection({ src, children, ...props }) {
       useEffect(() => {
         if (customElements.get("forge-reveal")) return;
         const s = document.createElement("script");
         s.src = "/forge-reveal/forge-reveal.js";
         document.head.appendChild(s);
       }, []);
       return (
         <section style={{ height: "320vh", position: "relative" }}>
           <forge-reveal
             src={src}
             drive="scroll"
             ui="false"
             style={{ position: "sticky", top: 0, height: "100vh" }}
             {...props}
           />
           {children}
         </section>
       );
     }
     ```
   - *Webflow, Framer, Squarespace, Notion (no raw asset hosting):* host the standalone `<name>.html` on GitHub
     Pages, Cloudflare Pages, or Netlify and embed with `<iframe src="https://host/forklift.html?drive=auto&ui=false" style="border:0;width:100%;height:75vh" loading="lazy"></iframe>` (or drive it via `postMessage({ forgeReveal: "seek", progress: p }, "*")`).

5. **Programmatic control & events.** The element provides `el.seek(0..1)`, `el.play()`, `el.pause()`,
   `el.show("Label" or index)`, `el.next()`, `el.prev()`, `el.progress`, and dispatches `"ready"`, `"progress"`
   (`e.detail.progress`), and `"change"` (`e.detail.label`) — ideal for syncing text callouts to specific reveal
   percentages as the user scrolls.

## How it works (for modifying the skill)

- `scripts/build.py` grounds each mesh on `y = 0`, simplifies dense reconstructions to the `--faces` budget while
  splitting sharp creases (`> 38°`) so mechanical edges stay crisp, bakes noise-free multi-scale **3D voxel-cone
  ambient occlusion** (`ao`) and floor contact shadow in pure NumPy/SciPy, extracts topological feature edges +
  contour ribs (`wires`), samples clustered surface sintering points (`sparks`), and generates 3D axis-aligned
  Manhattan polylines + `+` crosshairs + terminal pinprick tips (`traces`) anchored to mesh ridges.
- `assets/forge-reveal.js` renders into linear half-float HDR (`RGBA16F`, with automatic `RGBA8` fallback): first a
  mirrored `y = -y` planar reflection pass blurred at two roughness scales, then the seamless studio floor + solid
  AO clay mesh + additive incandescent wireframe, sparks, and CAD traces, followed by a 3-stage Gaussian bloom
  pyramid (thresholded strictly above diffuse white so white clay never blooms) and ACES filmic tonemapping.
- `scripts/shots.py` drives headless Chrome or Edge via deterministic query hooks (`?freeze=2.8&progress=0.48`,
  `&mouse=0.48,0.47`) to write the five verification stills.

## Limits to be honest about

- Very high-frequency colour decals or tiny text on textures are simplified to per-vertex colours at the `--faces`
  budget; default `"clay"` mode renders clean monochrome studio clay like an architectural or industrial prototype.
- Planar floor reflection requires `background` not to be `"transparent"`; when `background="transparent"` is used
  to float the object over custom page content, the floor backdrop is hidden automatically.
- Needs WebGL2 (supported in all current desktop and mobile browsers).
