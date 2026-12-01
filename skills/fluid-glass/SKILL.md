---
name: fluid-glass
description: Build frosted optical glass cards, KPI stat tiles, Bento dashboard widgets, or custom HTML containers with real-time interactive GPU fluid simulations pooled at the bottom and diffusing smoothly upward beneath progressive frosted glass. Supports any data (metrics, badges, captions, sparklines, key-value rows, CSV/JSON decks, or arbitrary custom HTML/React children) and embeds 5 ultra-fast GPU fluid modes — Silk (iridescent folded liquid silk & prism facets, default), Ink (Navier-Stokes marbled pigment plumes), Wave (2D shallow-water ripple tank & chromatic caustics), Ferro (magnetic capillary liquid lobes), and Caustic (zero-iteration curl-vortex sheets) — sharing a single WebGL2 context so even multi-card Bento grids run at 60fps without slowing down the page. Output is one self-contained HTML file plus a drop-in <fluid-glass> web component. Use whenever the user wants a frosted glass card with fluid/liquid at the bottom, glassmorphism KPI/metric card, interactive liquid Bento tile, Apple/Stripe-style refractive glass data card, or lightweight web fluid container, even if they do not name this skill.
---

# Fluid glass: any data on frosted glass → live GPU bottom fluid simulations

The user gives data, text, or custom HTML (or asks for a demo). You deliver **one self-contained HTML file** (no
server, no internet, opens by double-click, embeds as an iframe) plus a **drop-in `<fluid-glass>` web component** in
which:

- **any data or markup** sits crisp and legible on the smoked or pearl frosted optical glass surface — fintech
  scheduled-payment instruments with **circular LED dot-matrix numerals** and an orbital cycle dial, hero KPI metrics
  with frosted pill badges, sparklines, breakdown rows, or arbitrary slotted HTML / React components,
- **real-time GPU liquid** pools and swirls in the lower chamber, diffusing upward through a **3-stage Dual-Kawase
  optical scatter pyramid** + **3D internal Fresnel glass wall glow** (bioluminescent mint-aqua & lavender on smoked
  fintech glass by default, or cobalt/emerald/amber/amethyst on pearl glass),
- **moving or clicking the cursor** across the card physically stirs the fluid, wakes ripples or capillary lobes, sways
  the orbital node, and gently tilts the glass in 3D perspective,
- **five affordable GPU fluid engines** (`silk`, `ink`, `wave`, `ferro`, `caustic`) are built in and share **one
  single offscreen WebGL2 context** across the entire page, sleeping automatically when scrolled offscreen so the host
  page never slows down.

## First, ask

Start every job with a short intake, so the person knows what they can put on the glass and which fluid feel fits
their page. Ask **once, in one round**, before building.

How to ask:

- Ask only what the request has not already answered. If they wrote "make a frosted glass savings card showing 37% for
  July with blue silk fluid for my Next.js dashboard", the data, fluid, palette, and destination are settled; build
  right away or ask only what is missing.
- If your environment gives you a multiple-choice question tool, use it so they can click answers; otherwise ask in
  plain text as a short numbered list. Put the recommended choice first and mark it as the default.
- At most four questions. Everything else has tuned defaults and is easier to tweak once they see the live card.
- Plain words, no internal shader or uniform names.
- If they say "just make it" or do not answer, use the defaults and build.

The questions, in this order of importance:

1. **What goes on the glass.** "Should I build a **multi-card Fintech / Bento kit** (2–4 cards showing different
   metrics, charts, orbital cycles, or spend meters) or a single hero card? Give me your metrics, a JSON/CSV file, or
   an HTML snippet — or run `--demo` for the built-in 3-card Fintech Kit (*Scheduled Payments*, *Treasury Yield*, and
   *Corporate Spend*)."
2. **Fluid feel at the bottom.** "Start with a **signature mix** across the kit (`Silk`, `Wave`, and `Ferro` — default)
   or unify on folded **Silk**, billowing **Ink**, shallow-water **Wave**, magnetic **Ferro**, or featherweight
   **Caustic** curtains?"
3. **Glass & colour theme.** "Smoked **Fintech** dark-glass trio (`fintech` sea-glass mint/lavender, `cypher` midnight
   sapphire/cyan, `aurum` bronze/champagne — default), light pearl glass (**Cobalt**, **Emerald**, **Amber**,
   **Amethyst**), dark **Obsidian**, or custom `#hex` colours?"
4. **Where it will live.** "Standalone page to open and try, a multi-card Bento grid, or wired directly into your
   existing website? If a site, point me at the folder and say where the card(s) belong."

Do not ask up front about simulation grid resolution, Jacobi iterations, frost line height, or corner radius. After
the first build, mention in one or two lines what they can adjust in plain words (higher or lower frost line if they
add more text, stronger or subtler blur, flat non-tilting card, dark obsidian glass, or switching between the 5 fluid
modes).

Then say back, in one line, what you are about to build ("Savings rate 37% on frosted pearl glass with cobalt silk
fluid: building now"), and build.

## One command

This skill needs **only Python 3.9+** — zero `pip` packages and zero build tools. `<this skill's folder>` below is
wherever this `SKILL.md` lives.

```
python <this skill's folder>/scripts/fluid_glass.py --demo --open
```

Or pass the user's own metric inline, a JSON/CSV deck, or an HTML snippet:

```
python <this skill's folder>/scripts/fluid_glass.py \
  --label "Savings rate" --badge "July" --value "37%" \
  --caption "increase in savings compared to {July 2024}, keep up the great work." \
  --open
```

```
python <this skill's folder>/scripts/fluid_glass.py metrics.json --layout grid --open
```

It builds `./fluid-glass/<name>.html`, a drop-in `<name>_embed/` folder beside it (`fluid-glass.js`, `<name>.json`,
`example.html`), and six verification stills (`<name>_shots/`) if Chrome or Edge is installed.

- Wrap secondary words inside `{braces}` in `--caption` (e.g. `{July 2024}`) to style them in the muted secondary ink
  tone automatically.
- Multiple cards in a `.json` or `.csv` file either become a switchable deck (`--layout card`, default) or a
  responsive Bento dashboard grid (`--layout grid`).
- Giving an `.html` file slots that exact HTML directly onto the frosted glass surface.

Options (all optional):

| option | what it does |
|---|---|
| `--out page.html` | where to write the standalone page. |
| `--fluid silk` | starting bottom fluid engine: `silk` (default), `ink`, `wave`, `ferro`, `caustic`. |
| `--palette fintech` | `fintech` (sea-glass mint/lavender), `cypher` (sapphire/cyan), `aurum` (smoked bronze/champagne), `cobalt` (light pearl + electric blue), `emerald`, `amber`, `amethyst`, `obsidian`. Omit to let each card in a JSON kit use its own palette. |
| `--numerals auto` | `dot` (built-in 5×8 circular LED dot-matrix SVG numerals), `sans` (geometric sans), or `auto` (`dot` on dark fintech palettes). |
| `--orbital`, `--action` | include the central fintech orbital cycle ring; show the circular `↗` action button in the header. |
| `--layout auto` | `auto`/`kit`/`grid` shows multi-card kits side-by-side (all sharing 1 WebGL2 context); `card` shows a single switchable card. |
| `--frost 0.50` | fraction of the card from the top reserved for clean frosted glass (`0.20..0.85`). |
| `--blur 1.0` | optical frosted-glass scatter strength (`0..2`). |
| `--radius 28` | card corner radius in CSS pixels. |
| `--background --glass-color --primary-color --secondary-color --accent-color` | custom `#hex` overrides (`--background transparent` to sit over an existing page). |
| `--config '{"tilt":0,"speed":0.8}'` | bake any viewer setting (table below) in as the default. |
| `--no-shots` | skip the verification pictures. |

## Which fluid to pick (and what each costs)

All five simulations are bundled inside the single ~38 KB `fluid-glass.js` file and share **one offscreen WebGL2
context** across the whole document, so placing 8 or 16 Bento cards on a dashboard never hits browser WebGL context
limits or compiles shaders twice:

| `fluid` | physics & visual character | GPU cost per visible card | best for |
|---|---|---|---|
| `silk` *(default)* | Divergence-free **Navier-Stokes** velocity advecting a relaxing Lagrangian silk sheet + diagonal prism refraction seam + thin-film coral/violet dispersion | ~0.14 ms (`128×128` `RGBA16F`) | Hero KPI cards, fintech/SaaS stats, Apple/Stripe-style frosted glass |
| `ink` | High-vorticity **Navier-Stokes** 3-pigment dye plumes billowing upward against gravity stratification | ~0.16 ms (`128×128` `RGBA16F`) | Creative metrics, AI/analytics cards, dramatic cursor vortex trails |
| `wave` | 2-substep **2D Shallow-Water Wave PDE** with wall reflections, Snell refraction, and RGB chromatic caustics | ~0.09 ms (`128×128` `RGBA16F`) | Clean architectural cards, click-to-splash droplet feedback |
| `ferro` | Viscous capillary **smooth-min lobes** coupled to Navier-Stokes + magnetic cursor attraction & studio softbox reflections | ~0.15 ms (`128×128` `RGBA16F`) | Tactile hardware/lab/crypto cards where the liquid reaches for the pointer |
| `caustic` | Zero-iteration analytical **curl-flow + trailing point-vortex wake** (zero simulation FBO passes) | **< 0.04 ms** | Huge 12–30 card Bento grids or ultra-low-power mobile budgets |

Built-in performance guards:
- **Offscreen sleep:** `IntersectionObserver` + `document.hidden` pause simulation and rendering completely (`0 ms`)
  whenever a card scrolls out of view or the tab is backgrounded.
- **Adaptive frame-budget governor:** if frame times ever exceed ~23 ms (or >6 cards animate in view at once), Jacobi
  pressure passes automatically step down (`10 → 5`) so page scrolling and UI interactions stay locked at 60 fps.

## Then look at it

Always inspect the check pictures (`<page>_shots/`: `fluid_silk.png`, `fluid_ink.png`, `fluid_wave.png`,
`fluid_ferro.png`, `fluid_caustic.png`, and `hover_stir.png`) before handing off. Fix anything off, rebuild, and note
what still images cannot capture: live fluid momentum, ripple rebound off the rounded glass walls, and subtle 3D tilt.

- *Text legibility.* Check that every line of text, sparkline, or table row sits comfortably in the clean upper
  frosted zone with crisp contrast. If tall content overlaps sharp high-contrast fluid ridges at the bottom, rebuild
  with a higher `--frost` (e.g. `--frost 0.65`) or taller card height (`--fg-height: 520px`).
- *Smooth frost scatter.* Between the bottom liquid and the text, sharp creases and iridescent fringes must dissolve
  progressively into soft optical glow — never a hard horizontal cut.
- *Glass rim & pill.* The rounded corners should show a delicate specular bevel highlight against the page backdrop,
  and the top-right badge pill should align cleanly with the label.

## Settings

Every setting works live in the standalone page's URL (`page.html?fluid=wave&palette=obsidian`), as an HTML attribute
on `<fluid-glass>`, or baked in via `--config`.

| setting | default | meaning |
|---|---|---|
| `fluid` | `"silk"` | `"silk"`, `"ink"`, `"wave"`, `"ferro"`, or `"caustic"`. |
| `palette` | `"cobalt"` | `"cobalt"`, `"emerald"`, `"amber"`, `"amethyst"`, or `"obsidian"` (dark mode). |
| `label`, `badge`, `value`, `delta`, `caption` | `""` | quick built-in KPI data attributes (ignored when custom HTML children are slotted inside `<fluid-glass>`). |
| `frost` | `0.54` | clean frosted upper fraction of the card (`0.15..0.88`). |
| `blur` | `1.0` | Dual-Kawase progressive optical scatter intensity (`0..2.5`). |
| `speed` | `1.0` | autonomous idle fluid motion speed (`0` = still until stirred by cursor). |
| `reactivity` | `1.0` | cursor stir, ripple, and capillary pull intensity (`0` = non-interactive). |
| `iridescence` | `1.0` | thin-film chromatic dispersion strength along liquid folds (`0` = pure monochrome blue/emerald/etc.). |
| `radius`, `bevel` | `28`, `1.0` | card corner radius in CSS px; specular 3D glass rim intensity. |
| `tilt` | `1.0` | subtle 3D perspective card tilt + lateral gravity slosh on hover (`0` = flat card). |
| `simRes` | `128` | internal GPU simulation grid (`64..192`, set via `--config`). |
| `ui` | `true` | show the floating fluid/card switcher pill in standalone `page` mode. |

## Put it in their site

Every build outputs:

- `<name>.html`: one standalone file with viewer, data, and all 5 fluid engines inside (also works via `<iframe>`).
- `<name>_embed/`: `fluid-glass.js` (zero-dependency custom element), `<name>.json`, and `example.html`.

### 1. Built-in KPI / metric card (plain HTML, Astro, Vue, Svelte)

```html
<script src="/fluid-glass/fluid-glass.js"></script>

<fluid-glass
  label="Savings rate"
  badge="July"
  value="37%"
  caption="increase in savings compared to {July 2024}, keep up the great work."
  fluid="silk"
  palette="cobalt"
  style="--fg-width: 356px; --fg-height: 458px">
</fluid-glass>
```

### 2. Arbitrary custom HTML, charts, or components on the frosted glass

Anything placed inside `<fluid-glass>...</fluid-glass>` renders in the upper frosted glass layer automatically:

```html
<fluid-glass fluid="wave" palette="obsidian" frost="0.62" style="--fg-width: 380px; --fg-height: 480px">
  <div style="display:flex;justify-content:space-between;align-items:center">
    <span>Active compute</span>
    <span style="opacity:0.65;font-size:12px">US-West</span>
  </div>
  <strong style="font-size:56px;letter-spacing:-0.04em;margin:12px 0">99.98%</strong>
  <p style="margin:0;opacity:0.8">Zero thermal throttling across 128 GPU nodes.</p>
</fluid-glass>
```

### 3. React / Next.js client component

```jsx
"use client";
import { useEffect } from "react";

export default function FluidGlassCard({ children, ...props }) {
  useEffect(() => {
    if (customElements.get("fluid-glass")) return;
    const s = document.createElement("script");
    s.src = "/fluid-glass/fluid-glass.js";
    s.async = true;
    document.head.appendChild(s);
  }, []);

  return <fluid-glass {...props}>{children}</fluid-glass>;
}
```

### 4. Programmatic control & live data updates

```js
const card = document.querySelector("fluid-glass");
card.setFluid("ferro"); // "silk" | "ink" | "wave" | "ferro" | "caustic"
card.setData({ label: "Savings rate", badge: "August", value: "41%", caption: "up from {37% in July}." });
card.impulse(0.5, 0.72, 0.4, 0.2); // trigger a splash when live WebSocket data arrives
```

## How it works

1. **Shared offscreen WebGL2 singleton.** One `WebGL2RenderingContext` compiles 11 tiny GLSL ES 3.0 passes once for the
   entire page and maintains compact `128×128` half-float (`RGBA16F`, with automatic `RGBA8` fallback) ping-pong
   buffers per active card (~320 KB VRAM per card).
2. **Five GPU fluid solvers.** `silk`, `ink`, and `ferro` share a divergence-free Jos Stam Stable Fluids solver
   (semi-Lagrangian advection, curl + vorticity confinement, Jacobi pressure projection) driving respectively a
   relaxing Lagrangian silk-fold + prism-refraction sheet, 3-channel marbled pigment plumes, or smooth-min capillary
   lobes; `wave` integrates the 2D shallow-water wave PDE with chromatic Snell caustics; `caustic` evaluates an
   analytical curl streamfunction deflected by trailing cursor point vortices in zero simulation passes.
3. **Progressive optical frosted glass.** Each frame renders crisp fluid into `Mip0`, downsamples a 3-stage
   Dual-Kawase blur pyramid (`Mip1..Mip3`), and composites across the rounded SDF card by ramping blur radius + pearl
   (or obsidian) glass scatter smoothly from clear glass at the bottom to dense frost under the upper typography,
   finished with silica anti-banding micro-grain and a 3D specular bevel rim.

## Limits to be honest about

- **Needs WebGL2.** Supported in every modern desktop and mobile browser (~97%+ global support). If WebGL2 is disabled,
  the data and typography still render inside the rounded card shell without the bottom WebGL fluid.
- **Not a full-page CSS `backdrop-filter` replacement.** `<fluid-glass>` blurs and refracts *its own* internal GPU
  bottom fluid chamber (which is why it works reliably across Chrome, Safari, and Firefox at 60 fps without browser
  `backdrop-filter` clipping bugs), rather than blurring arbitrary DOM elements behind the card.
