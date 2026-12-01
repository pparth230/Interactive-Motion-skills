# fluid-glass

Part of [Interactive motion skills](../../README.md).

Frosted glass cards for any data or HTML — alive at the bottom with real-time fluid simulations.

<img src="demo/preview.gif" width="480" alt="Three frosted glass cards holding live metrics, an orbital dial, a spline chart, and a dot-matrix meter with real-time GPU fluid simulations swirling at the bottom under the cursor">

- **Put any data or markup on the glass** — numbers, labels, charts, gauges, tables, multi-card kits, or arbitrary HTML and React components.
- **Five real-time GPU fluids built in** (`Silk`, `Ink`, `Wave`, `Ferro`, `Caustic`) that swirl, ripple, and slosh under the cursor and diffuse upward into frosted glass.
- **Fast on real pages** — 1 card or 20 cards share **one single WebGL2 context**, run physics on a tiny `128×128` grid, and sleep at `0 ms` when scrolled offscreen.
- **One HTML file** to open directly, plus a drop-in `<fluid-glass>` web component. Needs only Python 3.9+ (zero third-party packages).

**[Try the live demo](demo/demo.html)** (download and open, then move the cursor across the cards and switch fluid modes).

## Use it

### With an AI coding agent

Works with any agent that can read files and run a command: Claude Code, Codex, Antigravity, Cursor and others.

1. Clone the repository and give your agent this skill:

   ```
   git clone https://github.com/pparth230/Interactive-Motion-skills
   ```

   | agent | command |
   |---|---|
   | Claude Code | `cp -r Interactive-Motion-skills/skills/fluid-glass ~/.claude/skills/` |
   | Codex | `cp -r Interactive-Motion-skills/skills/fluid-glass ~/.codex/skills/` |
   | anything else | copy the folder into that agent's skills folder, or point the agent at `SKILL.md` |

2. Ask:

   > Make a 3-card fluid-glass dashboard section for my landing page

   or tell any agent directly:

   > Read SKILL.md in Interactive-Motion-skills/skills/fluid-glass and follow it.

### Without an agent (one command)

```
python scripts/fluid_glass.py --demo --open
```

Needs only Python 3.9+ (nothing installed system-wide). Pass your own card data inline, a `.json` / `.csv` file for a multi-card kit, or an `.html` snippet:

```
python scripts/fluid_glass.py metrics.json --open
```

## On the page

| | |
|---|---|
| Move the cursor across a card | stir the fluid, wake ripples, and gently tilt the glass |
| Click on the glass | drop a liquid splash impulse |
| Bottom mode bar (or Left / Right arrow keys) | switch between `Silk`, `Ink`, `Wave`, `Ferro`, and `Caustic` |

## Five embedded GPU fluids

| mode | what it simulates | GPU budget |
|---|---|---|
| `silk` *(default)* | Navier-Stokes advected folded liquid silk, prism seam & iridescent dispersion | ~0.14 ms |
| `ink` | High-vorticity Navier-Stokes marbled pigment plumes billowing against the frost line | ~0.16 ms |
| `wave` | 2D shallow-water ripple tank PDE with wall reflections & chromatic Snell caustics | ~0.09 ms |
| `ferro` | Viscous capillary liquid-glass lobes that bulge and bridge toward the cursor | ~0.15 ms |
| `caustic` | Zero-iteration analytical curl-vortex caustic curtains for large card grids | < 0.04 ms |

## Make it yours

Try any setting live in the address bar (`page.html?fluid=wave&palette=cobalt`), on the `<fluid-glass>` tag, or bake it in with `--config`.

| setting | default | |
|---|---|---|
| `fluid` | `silk` | `silk`, `ink`, `wave`, `ferro`, or `caustic` |
| `palette` | `teal` | smoked glass (`teal`, `sapphire`, `bronze`, `obsidian`) or light pearl glass (`cobalt`, `emerald`, `amber`, `amethyst`) |
| `numerals` | `auto` | `dot` (circular LED dot-matrix), `sans`, or `auto` |
| `frost` | `0.50` | upper frosted data zone coverage (`0.20..0.85`) |
| `blur` | `1.0` | optical frosted-glass scatter strength (`0..2`) |
| `iridescence` | `1.05` | chromatic dispersion along steep folds (`0` = monochrome) |
| `tilt` | `1.0` | subtle 3D hover tilt & gravity slosh (`0` = flat card) |
| `radius` | `38` | corner radius in pixels |

## Put it in your site

Copy `fluid-glass.js` from the generated `_embed` folder into your site and place `<fluid-glass>` anywhere — with attributes, JSON data, or any custom HTML children inside:

```html
<script src="fluid-glass.js"></script>

<fluid-glass fluid="silk" palette="teal">
  <h3>Active Nodes</h3>
  <strong>1,284</strong>
  <p>99.98% uptime across 38 edge regions.</p>
</fluid-glass>
```

Full React, Next.js, Astro, Vue, Svelte, multi-card kit, and live JS API (`setData`, `setFluid`, `impulse`) instructions are in [SKILL.md](SKILL.md).

## Licence

MIT. See [LICENSE](../../LICENSE).
