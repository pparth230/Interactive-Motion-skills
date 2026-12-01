# fluid-glass

Part of [Interactive motion skills](../../README.md).

Frosted optical glass cards & containers for any data — alive with real-time GPU fluid simulations at the bottom.

<img src="demo/preview.gif" width="560" alt="A 3-card smoked glass Fintech Kit — Scheduled Payments with orbital ring and Silk fluid, Treasury Yield with spline chart and Wave caustics, and Corporate Spend with LED dot burn meter and Ferro lobes">

- **Build multi-card Fintech & Bento kits or single hero cards** — split payment schedules with **circular LED dot-matrix numerals** and an orbital cycle dial, glowing area spline charts, 26-column LED burn gauges, breakdown rows, or arbitrary custom HTML and React components.
- **Five real-time GPU fluids built in** (`Silk`, `Ink`, `Wave`, `Ferro`, `Caustic`) across 8 smoked & pearl glass themes (`fintech`, `cypher`, `aurum`, `cobalt`, `emerald`, `amber`, `amethyst`, `obsidian`).
- **Fast on real production pages** — 1 card or 20 Bento cards share a **single offscreen WebGL2 context**, run physics on a tiny `128×128` grid, and sleep at `0 ms` when scrolled offscreen.
- **Zero Python packages needed** — builds with plain Python 3.9+ in under a second into one standalone HTML file plus a drop-in `<fluid-glass>` web component.

**[Try the live demo](demo/demo.html)** (download and open, then stir the glass with your cursor and switch fluid modes).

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

   > Make a fluid-glass KPI card for Monthly Revenue ($148k, +18%) for my Next.js landing page

   or tell any agent directly:

   > Read SKILL.md in Interactive-Motion-skills/skills/fluid-glass and follow it.

### Without an agent (one command)

```
python scripts/fluid_glass.py --demo --open
```

Needs only Python 3.9+ (nothing installed anywhere). Pass your own metric inline, a `.json` / `.csv` file for multi-card Bento grids, or an `.html` snippet:

```
python scripts/fluid_glass.py \
  --label "Savings rate" --badge "July" --value "37%" \
  --caption "increase in savings compared to {July 2024}, keep up the great work." \
  --open
```

## Five embedded GPU fluids

Switch live in the demo bar, via `fluid="..."` on `<fluid-glass>`, or with `--fluid`:

| mode | what it simulates | GPU budget |
|---|---|---|
| `silk` *(default)* | Navier-Stokes advected folded liquid silk, diagonal glass prism seam & coral/violet thin-film dispersion | ~0.14 ms |
| `ink` | High-vorticity Navier-Stokes marbled pigment plumes billowing against the frost line | ~0.16 ms |
| `wave` | 2D shallow-water ripple tank PDE with wall reflections & chromatic Snell caustics | ~0.09 ms |
| `ferro` | Viscous capillary liquid-glass lobes that bulge and bridge toward the cursor | ~0.15 ms |
| `caustic` | Zero-iteration analytical curl-vortex caustic curtains for huge multi-card dashboards | < 0.04 ms |

## Make it yours

Try any setting live in the address bar (`page.html?fluid=wave&palette=obsidian`), as an attribute on `<fluid-glass>`, or via `--config`:

| setting | default | |
|---|---|---|
| `fluid` | `silk` | `silk`, `ink`, `wave`, `ferro`, or `caustic` |
| `palette` | `fintech` | `fintech` (smoked sea-glass + mint-aqua & lavender), `cobalt` (light pearl glass + electric blue), `emerald`, `amber`, `amethyst`, or `obsidian` |
| `numerals` | `auto` | `dot` (circular LED dot-matrix), `sans`, or `auto` (`dot` on `fintech`) |
| `frost` | `0.50` | upper frosted data zone coverage (`0.20..0.85`) |
| `blur` | `1.0` | optical frosted-glass scatter strength (`0..2`) |
| `iridescence` | `1.05` | thin-film / lavender dispersion along steep folds (`0` = monochrome) |
| `tilt` | `1.0` | subtle 3D hover tilt & gravity slosh (`0` = flat card) |
| `radius` | `38` | corner radius in pixels |

## Put it in your site

Copy `fluid-glass.js` from the generated `_embed` folder into your site and drop `<fluid-glass>` anywhere — using fintech split attributes, KPI attributes, or arbitrary custom HTML children:

```html
<script src="fluid-glass.js"></script>

<fluid-glass
  label="Scheduled Payments"
  action
  value="$12,480"
  sublabel="Creative Cloud"
  right-value="08"
  right-sublabel="Aug"
  orbital
  bottom-label="Cloud Storage"
  bottom-value="$8,940"
  bottom-right-label="Sep"
  bottom-right-value="21"
  fluid="silk"
  palette="fintech">
</fluid-glass>
```

Full React, Next.js, Astro, Vue, Svelte, Bento grid, and live JS API (`setData`, `setFluid`, `impulse`) instructions are in [SKILL.md](SKILL.md).

## Licence

MIT. See [LICENSE](../../LICENSE).
