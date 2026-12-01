---
name: fluid-glass
description: Build frosted optical glass cards, stat tiles, multi-card Bento kits, or custom HTML containers with real-time interactive GPU fluid simulations pooled at the bottom and diffusing smoothly upward beneath progressive frosted glass. Supports any data (metrics, badges, orbital dials, spline charts, dot-matrix gauges, tables, CSV/JSON decks, or arbitrary custom HTML/React children) and embeds 5 ultra-fast GPU fluid modes — Silk (iridescent folded liquid silk & prism facets, default), Ink (Navier-Stokes marbled pigment plumes), Wave (2D shallow-water ripple tank & chromatic caustics), Ferro (magnetic capillary liquid lobes), and Caustic (zero-iteration curl-vortex sheets) — sharing a single WebGL2 context so multi-card grids run at 60fps without slowing down the page. Output is one self-contained HTML file plus a drop-in <fluid-glass> web component. Use whenever the user wants a frosted glass card with fluid/liquid at the bottom, glassmorphism stat/KPI cards, an interactive liquid Bento grid, a refractive glass data container, or a lightweight web fluid card kit, even if they do not name this skill.
---

# Fluid glass: any data on frosted glass → live GPU bottom fluid simulations

The user gives data, text, or custom HTML (or asks for a demo). You deliver **one self-contained HTML file** (no
server, no internet, opens by double-click, embeds as an iframe) plus a **drop-in `<fluid-glass>` web component** in
which:

- **any data or markup** sits crisp and legible on the frosted optical glass surface — numbers, pill badges, circular
  LED dot-matrix counters, orbital dials, spline charts, breakdown rows, or arbitrary slotted HTML / React components,
- **real-time GPU liquid** pools and swirls in the lower chamber, diffusing upward through a **3-stage Dual-Kawase
  optical scatter pyramid** + **3D internal Fresnel glass wall glow** so sharp liquid creases melt seamlessly into
  smoked or pearl frosted glass,
- **moving or clicking the cursor** across a card physically stirs the fluid, wakes ripples or capillary lobes, and
  gently tilts the glass in 3D perspective,
- **five affordable GPU fluid engines** (`silk`, `ink`, `wave`, `ferro`, `caustic`) are built in and share **one
  single offscreen WebGL2 context** across the entire page, sleeping automatically when scrolled offscreen so the host
  page never slows down.

## First, ask

Start every job with a short intake, so the person knows what they can put on the glass and which fluid feel fits
their page. Ask **once, in one round**, before building.

How to ask:

- Ask only what the request has not already answered. If they wrote "make 3 frosted glass metric cards with wave fluid
  for my Next.js hero", the layout, fluid, and destination are settled; ask only what is missing, or build right away.
- If your environment gives you a multiple-choice question tool, use it so they can click answers; otherwise ask in
  plain text as a short numbered list. Put the recommended choice first and mark it as the default.
- At most four questions. Everything else has tuned defaults and is easier to tweak once they see the live cards.
- Plain words, no internal shader or uniform names.
- If they say "just make it" or do not answer, use the defaults and build.

The questions, in this order of importance:

1. **What goes on the glass.** "Should I build a **multi-card kit** (2–4 cards showing different metrics, charts, or
   gauges) or a **single card**? Give me your numbers/text, a JSON/CSV file, or an HTML snippet — or run `--demo` to
   see a built-in 3-card kit right away."
2. **Fluid feel at the bottom.** "Start with a **mix** across the cards (`Silk`, `Wave`, and `Ferro` — default) or
   unify on folded **Silk**, billowing **Ink**, shallow-water **Wave**, magnetic **Ferro**, or featherweight
   **Caustic** curtains?"
3. **Glass & colour theme.** "Smoked dark glass (**Teal**, **Sapphire**, **Bronze**, **Obsidian** — default trio) or
   light frosted pearl glass (**Cobalt**, **Emerald**, **Amber**, **Amethyst**), or your own `#hex` colours?"
4. **Where it will live.** "Standalone page to open and try, or wired directly into your existing website? If a site,
   point me at the folder and say where the card(s) belong."

Do not ask up front about simulation grid resolution, Jacobi iterations, frost line height, or corner radius. After
the first build, mention in one or two lines what they can adjust in plain words (higher or lower frost line, dot-matrix
vs clean sans numbers, light pearl vs smoked dark glass, flat non-tilting cards, or switching between the 5 fluid
modes).

Then say back, in one line, what you are about to build ("Three smoked-glass metric cards with live Silk, Wave, and
Ferro fluids: building now"), and build.

## One command

This skill needs **only Python 3.9+** — zero `pip` packages and zero build tools. `<this skill's folder>` below is
wherever this `SKILL.md` lives.

```
python <this skill's folder>/scripts/fluid_glass.py --demo --open
```

Or pass the user's own data inline, a JSON/CSV card deck, or an HTML snippet:

```
python <this skill's folder>/scripts/fluid_glass.py metrics.json --open
```

```
python <this skill's folder>/scripts/fluid_glass.py \
  --label "Monthly Growth" --badge "Q3" --value "37%" \
  --caption "increase compared to {last quarter}, ahead of target." \
  --palette cobalt --open
```

It builds `./fluid-glass/<name>.html`, a drop-in `<name>_embed/` folder beside it (`fluid-glass.js`, JSON card data,
`example.html`), and six verification stills (`<name>_shots/`) if Chrome or Edge is installed.

Options (all optional):

| option | what it does |
|---|---|
| `--out page.html` | where to write the standalone page. |
| `--fluid silk` | starting bottom fluid engine: `silk` (default), `ink`, `wave`, `ferro`, `caustic`. |
| `--palette teal` | smoked dark glass (`teal`, `sapphire`, `bronze`, `obsidian`) or light pearl glass (`cobalt`, `emerald`, `amber`, `amethyst`). Omit to let each card in a JSON kit use its own palette. |
| `--numerals auto` | `dot` (built-in 5×8 circular LED dot-matrix SVG numerals), `sans` (geometric sans), or `auto`. |
| `--orbital`, `--action` | include the central orbital ring; show the circular `↗` action button in the header. |
| `--layout auto` | `auto`/`kit`/`grid` shows multi-card kits side-by-side (all sharing 1 WebGL2 context); `card` shows a single switchable card. |
| `--frost 0.50` | fraction of the card from the top reserved for clean frosted glass (`0.20..0.85`). |
| `--blur 1.0` | optical frosted-glass scatter strength (`0..2`). |
| `--radius 38` | card corner radius in CSS pixels. |
| `--background --glass-color --primary-color --secondary-color --accent-color` | custom `#hex` overrides (`--background transparent` to sit over an existing page). |
| `--config '{"tilt":0,"speed":0.8}'` | bake any viewer setting (table below) in as the default. |
| `--no-shots` | skip the verification pictures. |

## Which fluid to pick (and what each costs)

All five simulations are bundled inside the single ~40 KB `fluid-glass.js` file and share **one offscreen WebGL2
context** across the whole document, so placing 8 or 16 cards on a dashboard never hits browser WebGL context limits or
compiles shaders twice:

| `fluid` | physics & visual character | GPU cost per visible card | best for |
|---|---|---|---|
| `silk` *(default)* | Divergence-free **Navier-Stokes** velocity advecting a relaxing Lagrangian silk sheet + diagonal prism refraction seam + thin-film dispersion | ~0.14 ms (`128×128` `RGBA16F`) | Hero stat cards, smooth sculptural glass folds |
| `ink` | High-vorticity **Navier-Stokes** 3-pigment dye plumes billowing upward against gravity stratification | ~0.16 ms (`128×128` `RGBA16F`) | Dramatic cursor vortex trails & organic plumes |
| `wave` | 2-substep **2D Shallow-Water Wave PDE** with wall reflections, Snell refraction, and RGB chromatic caustics | ~0.09 ms (`128×128` `RGBA16F`) | Clean architectural cards, click-to-splash droplet ripples |
| `ferro` | Viscous capillary **smooth-min lobes** coupled to Navier-Stokes + magnetic cursor attraction & studio reflections | ~0.15 ms (`128×128` `RGBA16F`) | Tactile cards where glossy liquid lobes reach toward the pointer |
| `caustic` | Zero-iteration analytical **curl-flow + trailing point-vortex wake** (zero simulation FBO passes) | **< 0.04 ms** | Huge 12–30 card Bento grids or strict mobile budgets |

Built-in performance guards:
- **Offscreen sleep:** `IntersectionObserver` + `document.hidden` pause simulation and rendering completely (`0 ms`)
  whenever a card scrolls out of view or the tab is backgrounded.
- **Adaptive frame-budget governor:** if frame times ever exceed ~23 ms (or >6 cards animate in view at once), Jacobi
  pressure passes automatically step down (`10 → 5`) so page scrolling and UI interactions stay locked at 60 fps.

## Then look at it

Always inspect the check pictures (`<page>_shots/`) before handing off. Fix anything off, rebuild, and note what still
images cannot capture: live fluid momentum, ripple rebound off the rounded glass walls, and subtle 3D tilt.

- *Text legibility.* Check that every number, chart, gauge, or table row has clean contrast against the glass. If tall
  content overlaps bright fluid crests at the bottom, raise `--frost` (e.g. `--frost 0.65`) or card height.
- *Smooth frost scatter.* Between the bottom liquid and the upper glass, sharp creases must dissolve progressively into
  soft optical scatter — never a hard horizontal cut.
- *Cohesive multi-card alignment.* When building a multi-card kit, verify cards share consistent dimensions, corner
  radii, and balanced spacing above the switcher bar.

## Settings

| setting | default | meaning |
|---|---|---|
| `fluid` | `"silk"` | `"silk"`, `"ink"`, `"wave"`, `"ferro"`, or `"caustic"`. |
| `palette` | `"teal"` | smoked dark glass (`"teal"`, `"sapphire"`, `"bronze"`, `"obsidian"`) or light pearl glass (`"cobalt"`, `"emerald"`, `"amber"`, `"amethyst"`). |
| `numerals` | `"auto"` | `"dot"` (circular LED dot-matrix), `"sans"`, or `"auto"`. |
| `frost`, `blur` | `0.50`, `1.0` | clean frosted upper fraction (`0.15..0.88`); Dual-Kawase scatter strength (`0..2.5`). |
| `speed`, `reactivity` | `1.0`, `1.0` | idle fluid motion speed; cursor stir, ripple, and capillary pull strength. |
| `iridescence` | `1.05` | chromatic dispersion strength along liquid folds (`0` = monochrome). |
| `radius`, `bevel` | `38`, `1.0` | card corner radius in CSS px; 3D inner Fresnel rim & bevel intensity. |
| `tilt` | `1.0` | subtle 3D perspective card tilt + lateral gravity slosh on hover (`0` = flat card). |
| `simRes` | `128` | internal GPU simulation grid (`64..192`, set via `--config`). |
| `ui` | `true` | show the mode switcher pill in standalone mode. |

## Put it in their site

### 1. Arbitrary custom HTML, charts, or components on the frosted glass

Anything placed inside `<fluid-glass>...</fluid-glass>` renders in the upper frosted glass layer automatically:

```html
<script src="/fluid-glass/fluid-glass.js"></script>

<fluid-glass fluid="wave" palette="sapphire" frost="0.58" style="--fg-width: 340px; --fg-height: 480px">
  <div style="display:flex;justify-content:space-between;align-items:center">
    <span>Active compute</span>
    <span style="opacity:0.65;font-size:12px">US-West</span>
  </div>
  <strong style="font-size:56px;letter-spacing:-0.04em;margin:12px 0">99.98%</strong>
  <p style="margin:0;opacity:0.8">Zero thermal throttling across 128 GPU nodes.</p>
</fluid-glass>
```

### 2. Multi-card Bento row or single metric attributes

```html
<div style="display:flex;flex-wrap:wrap;gap:24px">
  <fluid-glass src="/fluid-glass/card_1.json"></fluid-glass>
  <fluid-glass src="/fluid-glass/card_2.json"></fluid-glass>
  <fluid-glass src="/fluid-glass/card_3.json"></fluid-glass>
</div>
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
card.setData({ label: "Active users", badge: "Live", value: "14,820" });
card.impulse(0.5, 0.72, 0.4, 0.2); // trigger a splash on live data events
```

## How it works

1. **Shared offscreen WebGL2 singleton.** One `WebGL2RenderingContext` compiles 11 compact GLSL ES 3.0 passes once for
   the entire page and maintains `128×128` half-float (`RGBA16F`, with automatic `RGBA8` fallback) ping-pong buffers
   per active card (~320 KB VRAM per card).
2. **Five GPU fluid solvers.** `silk`, `ink`, and `ferro` share a divergence-free Jos Stam Stable Fluids solver driving
   respectively a relaxing Lagrangian silk-fold + prism-refraction sheet, 3-channel marbled pigment plumes, or
   smooth-min capillary lobes; `wave` integrates the 2D shallow-water wave PDE with chromatic Snell caustics; `caustic`
   evaluates an analytical curl streamfunction deflected by trailing cursor point vortices in zero simulation passes.
3. **Progressive optical frosted glass.** Each frame renders crisp fluid into `Mip0`, downsamples a 3-stage
   Dual-Kawase blur pyramid (`Mip1..Mip3`), and composites across the rounded SDF card by ramping blur radius + smoked
   or pearl glass scatter smoothly from clear glass at the bottom to dense frost under the upper data, finished with
   silica micro-grain and a 3D Fresnel glass rim.

## Limits to be honest about

- **Needs WebGL2.** Supported in every modern desktop and mobile browser (~97%+ global support). If WebGL2 is disabled,
  the data and typography still render inside the rounded card shell without the bottom WebGL fluid.
- **Self-contained internal refraction.** `<fluid-glass>` blurs and refracts its own internal GPU bottom fluid chamber
  (working consistently at 60 fps across Chrome, Safari, and Firefox without CSS `backdrop-filter` clipping glitches)
  rather than blurring arbitrary DOM elements behind the card.
