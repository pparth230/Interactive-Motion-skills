/**
 * <fluid-glass> — Frosted optical glass card & container with real-time GPU bottom fluid simulations.
 *
 * Zero dependencies. Shares a single offscreen WebGL2 simulation & Kawase frost-blur engine across
 * all <fluid-glass> instances on the page so 1 card or 20 Bento cards run on one GPU context without
 * slowing down the host site (compact 128x128 half-float grid, IntersectionObserver sleep, and an
 * adaptive frame-budget governor).
 *
 * Embedded fluid modes (`fluid` attribute):
 *   - "silk"    (default) Navier-Stokes advected folded liquid silk, prism facets & thin-film dispersion
 *   - "ink"     Navier-Stokes high-vorticity marbled pigment plumes with buoyant stratification
 *   - "wave"    2D shallow-water ripple PDE with wall reflections & chromatic Snell caustics
 *   - "ferro"   Magnetic/capillary viscous liquid lobes that bulge and bridge toward the cursor
 *   - "caustic" Zero-iteration analytical curl-vortex caustic curtains (ultra-low GPU budget mode)
 */
(function () {
  "use strict";

  if (customElements.get("fluid-glass")) return;

  const PALETTES = {
    teal: {
      pageBg: "#051314",
      pageGlow: "radial-gradient(ellipse 66% 62% at 32% 38%, rgba(26, 178, 164, 0.34) 0%, rgba(10, 62, 64, 0.22) 48%, #040c0d 100%)",
      glass: "#06191b",
      glassTop: "#082022",
      text: "#f6fffd",
      subtext: "#d8efec",
      muted: "#8cb0ad",
      pillBg: "rgba(255,255,255,0.08)",
      pillBorder: "rgba(180,255,245,0.28)",
      pillRing: "rgba(0,0,0,0.35)",
      deep: "#052629",
      primary: "#0fa896",
      secondary: "#3be2cb",
      accent: "#c8b2ff",
      violet: "#7566e8",
      dark: true,
      fintechRim: true,
      defaultNumerals: "dot",
      uiAccent: "#5efce6",
    },
    sapphire: {
      pageBg: "#050c16",
      pageGlow: "radial-gradient(ellipse 68% 62% at 50% 38%, rgba(34, 118, 255, 0.30) 0%, rgba(12, 34, 78, 0.22) 50%, #040810 100%)",
      glass: "#071222",
      glassTop: "#0a182d",
      text: "#f4f9ff",
      subtext: "#d4e4fa",
      muted: "#829ab8",
      pillBg: "rgba(96,185,255,0.10)",
      pillBorder: "rgba(150,215,255,0.30)",
      pillRing: "rgba(0,0,0,0.35)",
      deep: "#061b4d",
      primary: "#1c6eff",
      secondary: "#60deff",
      accent: "#d6adff",
      violet: "#6b4dff",
      dark: true,
      fintechRim: true,
      defaultNumerals: "dot",
      uiAccent: "#6ee2ff",
    },
    bronze: {
      pageBg: "#0e0a09",
      pageGlow: "radial-gradient(ellipse 66% 62% at 68% 38%, rgba(232, 134, 42, 0.26) 0%, rgba(58, 28, 22, 0.20) 50%, #090606 100%)",
      glass: "#16100e",
      glassTop: "#1e1613",
      text: "#fffaf4",
      subtext: "#eddcd0",
      muted: "#a89184",
      pillBg: "rgba(255,196,132,0.10)",
      pillBorder: "rgba(255,214,165,0.30)",
      pillRing: "rgba(0,0,0,0.38)",
      deep: "#3d160a",
      primary: "#e06d1b",
      secondary: "#ffc46b",
      accent: "#f3b0ff",
      violet: "#9d4edd",
      dark: true,
      fintechRim: true,
      defaultNumerals: "dot",
      uiAccent: "#ffca7a",
    },
    cobalt: {
      pageBg: "#e4e1e6",
      glass: "#ebe9ef",
      glassTop: "#f0eef4",
      text: "#15161a",
      subtext: "#26272e",
      muted: "#7c7e88",
      pillBg: "rgba(255,255,255,0.34)",
      pillBorder: "rgba(255,255,255,0.86)",
      pillRing: "rgba(24,26,38,0.06)",
      deep: "#0322cf",
      primary: "#0b52ff",
      secondary: "#7adfff",
      accent: "#ff6aa6",
      violet: "#6b38ff",
      dark: false,
    },
    emerald: {
      pageBg: "#e2e7e5",
      glass: "#f1f6f4",
      glassTop: "#f7faf9",
      text: "#131917",
      subtext: "#222c29",
      muted: "#707d78",
      pillBg: "rgba(255,255,255,0.48)",
      pillBorder: "rgba(255,255,255,0.90)",
      pillRing: "rgba(18,36,30,0.07)",
      deep: "#025949",
      primary: "#059e7b",
      secondary: "#7efae0",
      accent: "#d6ff6b",
      violet: "#0b72b5",
      dark: false,
    },
    amber: {
      pageBg: "#e8e3df",
      glass: "#f6f2ef",
      glassTop: "#faf8f6",
      text: "#191513",
      subtext: "#2d2522",
      muted: "#847873",
      pillBg: "rgba(255,255,255,0.50)",
      pillBorder: "rgba(255,255,255,0.90)",
      pillRing: "rgba(40,24,16,0.07)",
      deep: "#b82906",
      primary: "#f25713",
      secondary: "#ffd166",
      accent: "#ff5ca8",
      violet: "#8c2dff",
      dark: false,
    },
    amethyst: {
      pageBg: "#e5e1ea",
      glass: "#f3f0f7",
      glassTop: "#f8f6fb",
      text: "#17141d",
      subtext: "#292433",
      muted: "#7f788c",
      pillBg: "rgba(255,255,255,0.48)",
      pillBorder: "rgba(255,255,255,0.90)",
      pillRing: "rgba(30,20,46,0.07)",
      deep: "#3812c7",
      primary: "#6d2cff",
      secondary: "#7ce8ff",
      accent: "#ff6bc9",
      violet: "#2563ff",
      dark: false,
    },
    obsidian: {
      pageBg: "#0b0c10",
      glass: "#161822",
      glassTop: "#1c1f2b",
      text: "#f5f7fc",
      subtext: "#d6dae6",
      muted: "#82889a",
      pillBg: "rgba(255,255,255,0.06)",
      pillBorder: "rgba(255,255,255,0.18)",
      pillRing: "rgba(0,0,0,0.35)",
      deep: "#0428db",
      primary: "#1a66ff",
      secondary: "#7ce6ff",
      accent: "#ff66aa",
      violet: "#7538ff",
      dark: true,
    },
  };

  // Backward-compatible aliases
  PALETTES.fintech = PALETTES.teal;
  PALETTES.cypher = PALETTES.sapphire;
  PALETTES.aurum = PALETTES.bronze;

  const FLUID_MODES = ["silk", "ink", "wave", "ferro", "caustic"];
  const FLUID_LABELS = {
    silk: "Silk",
    ink: "Ink",
    wave: "Wave",
    ferro: "Ferro",
    caustic: "Caustic",
  };

  const DEFAULTS = {
    fluid: "silk",
    palette: "teal",
    numerals: "auto",  // "auto" (dot on fintech, sans otherwise), "dot", or "sans"
    frost: 0.50,       // fraction from top covered by clean frosted data zone (0.20..0.85)
    blur: 1.0,         // progressive optical Kawase scatter strength
    speed: 1.0,        // autonomous motion rate
    reactivity: 1.0,   // cursor stir & ripple strength
    iridescence: 1.05, // thin-film chromatic dispersion strength
    radius: 38,        // corner radius in CSS px
    bevel: 1.0,        // specular glass edge rim intensity
    tilt: 1.0,         // subtle 3D card perspective tilt on hover (0 = flat)
    simRes: 128,       // internal GPU grid size (96..192)
    ui: true,          // show minimal fluid/card switcher pill when in standalone page mode
    animateValue: true,
  };

  // Crisp 5x8 circular LED dot-matrix glyph bitmaps (row bitmasks, bit 4 = left .. bit 0 = right)
  const DOT_GLYPHS = {
    "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e, 0x00],
    "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e, 0x00],
    "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f, 0x00],
    "3": [0x0e, 0x11, 0x01, 0x06, 0x01, 0x11, 0x0e, 0x00],
    "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02, 0x00],
    "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e, 0x00],
    "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e, 0x00],
    "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08, 0x00],
    "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e, 0x00],
    "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c, 0x00],
    "$": [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04, 0x00],
    ",": [0x00, 0x00, 0x00, 0x00, 0x00, 0x06, 0x04, 0x08],
    ".": [0x00, 0x00, 0x00, 0x00, 0x00, 0x06, 0x06, 0x00],
    "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13, 0x00],
    "+": [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00, 0x00],
    "-": [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00, 0x00],
    ":": [0x00, 0x06, 0x06, 0x00, 0x06, 0x06, 0x00, 0x00],
    "k": [0x10, 0x10, 0x12, 0x14, 0x18, 0x14, 0x12, 0x00],
    "m": [0x00, 0x00, 0x1a, 0x15, 0x15, 0x11, 0x11, 0x00],
    " ": [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  };

  function renderDotMatrixSvg(text, heightPx = 31) {
    const chars = String(text ?? "").split("");
    const step = 4.2;
    const dotR = 1.38;
    let cursorX = 0;
    const circles = [];

    for (const rawCh of chars) {
      const ch = DOT_GLYPHS[rawCh] ? rawCh : DOT_GLYPHS[rawCh.toLowerCase()] ? rawCh.toLowerCase() : null;
      if (!ch) {
        cursorX += step * 4;
        continue;
      }
      const rows = DOT_GLYPHS[ch];
      const isNarrow = ch === "," || ch === "." || ch === ":";
      const cols = isNarrow ? 3 : 5;
      const colOffset = isNarrow ? 1 : 0;

      for (let r = 0; r < 8; r++) {
        const mask = rows[r];
        if (!mask) continue;
        for (let c = 0; c < cols; c++) {
          const bit = 4 - (c + colOffset);
          if ((mask >> bit) & 1) {
            const cx = (cursorX + c * step + dotR + 0.5).toFixed(2);
            const cy = (r * step + dotR + 0.5).toFixed(2);
            circles.push(`<circle cx="${cx}" cy="${cy}" r="${dotR}"/>`);
          }
        }
      }
      cursorX += (cols + (isNarrow ? 0.9 : 1.45)) * step;
    }

    const totalW = Math.max(10, cursorX - step * 0.8);
    const totalH = 8 * step + 1;
    const widthPx = ((totalW / totalH) * heightPx).toFixed(1);
    return `<svg class="fg-dot-svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${totalW.toFixed(1)} ${totalH.toFixed(1)}" fill="currentColor" aria-label="${escHtml(text)}" role="img">${circles.join("")}</svg>`;
  }

  function hexToRgb(hex, fallback) {
    if (!hex || typeof hex !== "string") return fallback;
    let s = hex.trim().replace(/^#/, "");
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (s.length !== 6) return fallback;
    const n = parseInt(s, 16);
    if (Number.isNaN(n)) return fallback;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /** Format caption supporting `{muted text}` or `**muted text**` tokens cleanly. */
  function formatCaption(str) {
    const safe = escHtml(str);
    return safe
      .replace(/\{([^{}]+)\}/g, '<span class="fg-muted">$1</span>')
      .replace(/\*\*([^*]+)\*\*/g, '<span class="fg-muted">$1</span>');
  }

  /* ==========================================================================
   * Shared WebGL2 Fluid & Optical Frost Singleton Engine
   * ========================================================================== */
  const VERT_QUAD = `#version 300 es
  precision highp float;
  out vec2 vUv;
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    vUv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  // 1. Advection pass (semi-Lagrangian, handles both velocity & scalar/warp fields)
  const FRAG_ADVECT = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uDt;
  uniform float uDissipation;
  uniform int uIsWarp; // 1 = relax toward vUv (for silk Lagrangian coordinates)
  void main() {
    vec2 vel = texture(uVelocity, vUv).xy;
    vec2 coord = clamp(vUv - uDt * vel, uTexel * 0.5, 1.0 - uTexel * 0.5);
    vec4 sampleVal = texture(uSource, coord);
    if (uIsWarp == 1) {
      vec2 rest = vUv;
      vec2 warped = mix(rest, sampleVal.xy, uDissipation);
      // Store smooth velocity curl / fold memory in zw
      fragColor = vec4(warped, sampleVal.zw * 0.985 + vel * 0.025);
    } else {
      fragColor = sampleVal * uDissipation;
    }
  }`;

  // 2. Force injection: autonomous bottom plumes + cursor velocity/dye splat + tilt gravity
  const FRAG_SPLAT = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uTarget;
  uniform int uMode;       // 0 = velocity, 1 = dye/pigment
  uniform int uFluidType;  // 0=silk, 1=ink, 2=wave, 3=ferro
  uniform float uTime;
  uniform float uDt;
  uniform float uAspect;
  uniform float uSpeed;
  uniform vec2 uPointer;      // UV (0..1, y=0 bottom)
  uniform vec2 uPointerDelta; // UV velocity
  uniform float uPointerActive;
  uniform vec2 uTilt;
  uniform float uSeed;

  void main() {
    vec4 base = texture(uTarget, vUv);
    vec2 p = vUv;
    float t = uTime * uSpeed + uSeed * 13.7;

    if (uMode == 0) {
      vec2 v = base.xy;

      // Gentle autonomous bottom currents confined to lower 52% of card
      float bottomMask = smoothstep(0.66, 0.06, p.y);
      vec2 jet1 = vec2(0.28 + 0.16 * sin(t * 0.62), 0.14 + 0.05 * cos(t * 0.85));
      vec2 jet2 = vec2(0.72 + 0.15 * cos(t * 0.53 + 1.4), 0.17 + 0.06 * sin(t * 0.77));
      vec2 d1 = (p - jet1) * vec2(1.0, 1.0 / uAspect);
      vec2 d2 = (p - jet2) * vec2(1.0, 1.0 / uAspect);
      float g1 = exp(-dot(d1, d1) / 0.022);
      float g2 = exp(-dot(d2, d2) / 0.024);

      vec2 dir1 = vec2(cos(t * 0.45) * 0.55 + 0.25, 0.42 + 0.25 * sin(t * 0.7));
      vec2 dir2 = vec2(-sin(t * 0.41) * 0.55 - 0.22, 0.36 + 0.25 * cos(t * 0.63));
      float strength = (uFluidType == 1) ? 0.85 : 0.48;
      v += (dir1 * g1 + dir2 * g2) * uDt * strength * bottomMask;

      // Gentle downward stratification above frost line so fluid pools naturally at bottom
      float ceilingPush = smoothstep(0.46, 0.78, p.y);
      v.y -= ceilingPush * uDt * 0.52;

      // Subtle lateral slosh from card 3D hover tilt
      v += uTilt * bottomMask * uDt * 0.45;

      // Live cursor stir splat
      if (uPointerActive > 0.001) {
        vec2 dp = (p - uPointer) * vec2(1.0, 1.0 / uAspect);
        float radius = (uFluidType == 3) ? 0.016 : 0.012;
        float splat = exp(-dot(dp, dp) / radius) * uPointerActive;
        v += uPointerDelta * splat * 18.0;
        if (uFluidType == 3) {
          // Ferro capillary attraction toward cursor in lower half
          v -= dp * splat * 1.65 * smoothstep(0.72, 0.05, uPointer.y);
        }
      }

      // Soft wall boundary damping
      float wallX = smoothstep(0.0, 0.04, p.x) * smoothstep(1.0, 0.96, p.x);
      float wallY = smoothstep(0.0, 0.04, p.y) * smoothstep(1.0, 0.94, p.y);
      v *= mix(0.65, 1.0, wallX * wallY);
      fragColor = vec4(clamp(v, vec2(-3.5), vec2(3.5)), 0.0, 1.0);
    } else {
      // Pigment / dye injection for "ink" & "ferro"
      vec3 dye = base.rgb;
      float t2 = t * 0.8;
      vec2 noz1 = vec2(0.24 + 0.18 * sin(t2 * 0.7), 0.09);
      vec2 noz2 = vec2(0.54 + 0.16 * cos(t2 * 0.55 + 1.2), 0.07);
      vec2 noz3 = vec2(0.78 + 0.13 * sin(t2 * 0.63 + 2.5), 0.10);

      float s1 = exp(-dot(p - noz1, p - noz1) / 0.010);
      float s2 = exp(-dot(p - noz2, p - noz2) / 0.012);
      float s3 = exp(-dot(p - noz3, p - noz3) / 0.009);

      dye.r = clamp(dye.r + s1 * uDt * 1.45, 0.0, 1.35);
      dye.g = clamp(dye.g + s2 * uDt * 1.30, 0.0, 1.35);
      dye.b = clamp(dye.b + s3 * uDt * 1.25, 0.0, 1.35);

      // Keep top data region clean via soft upper dissipation
      dye *= 1.0 - smoothstep(0.48, 0.80, p.y) * uDt * 2.4;

      if (uPointerActive > 0.001) {
        vec2 dp = (p - uPointer) * vec2(1.0, 1.0 / uAspect);
        float sp = exp(-dot(dp, dp) / 0.009) * uPointerActive * clamp(length(uPointerDelta) * 28.0 + 0.18, 0.0, 1.3);
        float w = smoothstep(0.72, 0.18, p.y);
        dye += vec3(0.45, 0.72, 0.95) * sp * w * 0.55;
      }
      fragColor = vec4(clamp(dye, 0.0, 1.5), 1.0);
    }
  }`;

  // 3. Curl computation for vorticity confinement
  const FRAG_CURL = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uVelocity;
  uniform vec2 uTexel;
  void main() {
    float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).y;
    float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).y;
    float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).x;
    float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).x;
    fragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
  }`;

  // 4. Vorticity confinement force
  const FRAG_VORTICITY = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uVelocity;
  uniform sampler2D uCurl;
  uniform vec2 uTexel;
  uniform float uCurlStrength;
  uniform float uDt;
  void main() {
    float L = abs(texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x);
    float R = abs(texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x);
    float B = abs(texture(uCurl, vUv - vec2(0.0, uTexel.y)).x);
    float T = abs(texture(uCurl, vUv + vec2(0.0, uTexel.y)).x);
    float C = texture(uCurl, vUv).x;
    vec2 force = 0.5 * vec2(T - B, L - R);
    force /= (length(force) + 1e-4);
    force *= uCurlStrength * C;
    vec2 vel = texture(uVelocity, vUv).xy + force * uDt;
    fragColor = vec4(clamp(vel, vec2(-3.5), vec2(3.5)), 0.0, 1.0);
  }`;

  // 5. Divergence of velocity
  const FRAG_DIVERGENCE = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uVelocity;
  uniform vec2 uTexel;
  void main() {
    vec2 C = texture(uVelocity, vUv).xy;
    float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).x;
    float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).x;
    float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).y;
    float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).y;
    if (vUv.x < uTexel.x) L = -C.x;
    if (vUv.x > 1.0 - uTexel.x) R = -C.x;
    if (vUv.y < uTexel.y) B = -C.y;
    if (vUv.y > 1.0 - uTexel.y) T = -C.y;
    fragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
  }`;

  // 6. Jacobi pressure Poisson solver
  const FRAG_PRESSURE = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  uniform vec2 uTexel;
  void main() {
    float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
    float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
    float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
    float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
    float div = texture(uDivergence, vUv).x;
    fragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
  }`;

  // 7. Subtract pressure gradient -> divergence-free velocity
  const FRAG_GRADIENT = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;
  uniform vec2 uTexel;
  void main() {
    float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
    float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
    float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
    float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
    vec2 vel = texture(uVelocity, vUv).xy - 0.5 * vec2(R - L, T - B);
    fragColor = vec4(vel, 0.0, 1.0);
  }`;

  // 8. 2D Shallow-Water Wave PDE step (height in .x, vertical velocity in .y)
  const FRAG_WAVE = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uWave;
  uniform vec2 uTexel;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uAspect;
  uniform vec2 uPointer;
  uniform vec2 uPointerDelta;
  uniform float uPointerActive;
  uniform float uPulse;
  uniform vec2 uTilt;
  uniform float uSeed;

  void main() {
    vec2 cur = texture(uWave, vUv).xy;
    float h = cur.x;
    float v = cur.y;

    float hL = texture(uWave, clamp(vUv - vec2(uTexel.x, 0.0), uTexel * 0.5, 1.0 - uTexel * 0.5)).x;
    float hR = texture(uWave, clamp(vUv + vec2(uTexel.x, 0.0), uTexel * 0.5, 1.0 - uTexel * 0.5)).x;
    float hB = texture(uWave, clamp(vUv - vec2(0.0, uTexel.y), uTexel * 0.5, 1.0 - uTexel * 0.5)).x;
    float hT = texture(uWave, clamp(vUv + vec2(0.0, uTexel.y), uTexel * 0.5, 1.0 - uTexel * 0.5)).x;

    float lap = (hL + hR + hB + hT - 4.0 * h);
    v += lap * 0.34;
    v *= 0.986;
    h += v;
    h *= 0.994;

    // Gentle autonomous swell emitters in lower pool
    float t = uTime * uSpeed + uSeed * 9.3;
    vec2 s1 = vec2(0.30 + 0.22 * sin(t * 0.72), 0.16 + 0.07 * cos(t * 0.95));
    vec2 s2 = vec2(0.72 + 0.18 * cos(t * 0.61 + 2.0), 0.22 + 0.08 * sin(t * 0.84));
    float d1 = length((vUv - s1) * vec2(1.0, 1.0 / uAspect));
    float d2 = length((vUv - s2) * vec2(1.0, 1.0 / uAspect));
    v += sin(t * 3.1) * exp(-d1 * d1 / 0.0045) * 0.020;
    v += cos(t * 2.5 + 1.1) * exp(-d2 * d2 / 0.0055) * 0.018;
    v += uTilt.x * (vUv.x - 0.5) * 0.0025 * smoothstep(0.65, 0.05, vUv.y);

    // Cursor wake & click droplet impulse
    if (uPointerActive > 0.001) {
      vec2 dp = (vUv - uPointer) * vec2(1.0, 1.0 / uAspect);
      float dist2 = dot(dp, dp);
      float speed = clamp(length(uPointerDelta) * 32.0, 0.0, 1.4);
      v -= exp(-dist2 / 0.0022) * (speed * 0.095 + uPulse * 0.24) * uPointerActive;
    }

    // Damp waves as they climb into upper frosted zone so liquid stays pooled below
    float upperDamp = smoothstep(0.64, 0.28, vUv.y);
    h *= mix(0.86, 1.0, upperDamp);
    v *= mix(0.84, 1.0, upperDamp);

    fragColor = vec4(clamp(h, -1.5, 1.5), clamp(v, -1.2, 1.2), 0.0, 1.0);
  }`;

  // 9. Fluid Surface Optical Synthesis Pass (evaluates crisp high-res fluid colors before frost pyramid)
  const FRAG_FLUID_SYNTH = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;

  uniform int uFluidType; // 0=silk, 1=ink, 2=wave, 3=ferro, 4=caustic
  uniform sampler2D uField;
  uniform sampler2D uVelocity;
  uniform vec2 uFieldTexel;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uAspect;
  uniform float uFrost;
  uniform float uIridescence;
  uniform vec2 uPointer;
  uniform float uPointerActive;
  uniform vec4 uVortexA; // xy = pos1, zw = vel1 (for caustic featherweight mode)
  uniform vec4 uVortexB; // xy = pos2, zw = vel2
  uniform vec3 uGlass;
  uniform vec3 uDeep;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uAccent;
  uniform vec3 uViolet;
  uniform float uSeed;

  // Smooth minimum for ferro/viscous coalescing lobes
  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * h * k * (1.0 / 6.0);
  }

  // Smooth tent-filtered lookup on simulation FBO so rendered curves are silky at any DPI
  vec4 sampleSmooth(sampler2D tex, vec2 uv, vec2 texel) {
    vec2 o = texel * 1.15;
    vec4 c = texture(tex, uv) * 4.0;
    c += texture(tex, uv + vec2(o.x, o.y)) * 1.5;
    c += texture(tex, uv + vec2(-o.x, o.y)) * 1.5;
    c += texture(tex, uv + vec2(o.x, -o.y)) * 1.5;
    c += texture(tex, uv + vec2(-o.x, -o.y)) * 1.5;
    return c * 0.1;
  }

  float evalFerroSdf(vec2 uv, float chamberTop, float t, vec2 vel) {
    vec2 p = vec2(uv.x, uv.y * uAspect);
    float baseFloor = (uv.y - (chamberTop * 0.54 + 0.032 * sin(uv.x * 5.2 + t * 0.62) + vel.y * 0.055)) * uAspect;
    float d = baseFloor;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 c = vec2(
        0.17 + 0.22 * fi + 0.085 * sin(t * (0.58 + fi * 0.14) + fi * 2.1) + vel.x * 0.055,
        (0.15 + 0.095 * (0.5 + 0.5 * sin(t * (0.72 + fi * 0.17) + fi * 1.5))) * uAspect
      );
      float r = (0.098 + 0.022 * cos(t * 0.85 + fi)) * uAspect;
      d = smin(d, length(p - c) - r, 0.15 * uAspect);
    }
    if (uPointerActive > 0.001) {
      vec2 mp = vec2(uPointer.x, min(uPointer.y, chamberTop + 0.13) * uAspect);
      float mr = 0.118 * uAspect * uPointerActive;
      d = smin(d, length(p - mp) - mr, 0.19 * uAspect);
    }
    return d;
  }

  // Iridescent thin-film dispersion blend matching the reference cobalt/cyan/coral-magenta folds
  vec3 shadeIridescent(float body, float ridge, float dispersion, float shadow) {
    vec3 col = mix(uDeep, uPrimary, smoothstep(0.04, 0.58, body));
    col = mix(col, uSecondary, smoothstep(0.48, 0.96, body) * 0.88);
    // Specular ice crest
    col += mix(uSecondary, vec3(1.0), 0.65) * pow(clamp(ridge, 0.0, 1.0), 2.5) * 0.55;
    // Chromatic thin-film dispersion band along steep fold flanks (coral-pink + ultraviolet)
    float fringe = clamp(dispersion, 0.0, 1.0) * uIridescence;
    vec3 film = mix(uViolet, uAccent, smoothstep(0.16, 0.74, dispersion));
    col = mix(col, film, fringe * 0.80);
    // Deep valley velvet contrast
    col *= mix(0.28, 1.04, clamp(1.0 - shadow, 0.0, 1.0));
    return col;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * uSpeed + uSeed * 7.13;
    float chamberTop = clamp(1.0 - uFrost + 0.16, 0.24, 0.86);

    vec3 fluidCol = uGlass;
    float presence = 0.0;
    float facetEdge = 0.0;

    if (uFluidType == 0) {
      /* ------------------------------------------------------------------
       * MODE 0: "silk" — Navier-Stokes Advected Folded Silk & Prism Facets
       * Matches the exact sculptural blue/cyan/coral-iridescent folds &
       * sharp diagonal glass refraction crease in the reference card.
       * ------------------------------------------------------------------ */
      vec4 warpSample = sampleSmooth(uField, uv, uFieldTexel);
      vec2 w = warpSample.xy;
      vec2 flowMem = warpSample.zw;
      vec2 disp = (w - uv) * 1.75 + flowMem * 0.26;

      // Sculptural broad wave coordinates advected by the live Navier-Stokes sheet
      vec2 q = vec2(uv.x, uv.y / max(chamberTop, 0.25)) + disp * 0.85;

      // 1. Foreground folded silk cushion (smooth sculptural pillow arching at lower-left & sweeping right)
      float crestY1 = 0.29 * exp(-pow((q.x - 0.14) * 2.25, 2.0))
                    + 0.14 * (1.0 - q.x * 0.55)
                    + 0.032 * sin(q.x * 4.4 - t * 0.48)
                    + disp.y * 0.44;
      float fold1 = (crestY1 - uv.y) * 6.8;
      float fgMask = smoothstep(-0.28, 0.34, fold1);

      // Smooth rounded 3D fold ridge & velvet ultramarine core (zero polar/atan pinch!)
      vec2 lobeP = vec2((q.x - 0.16) * 1.15 + (uv.y - 0.08) * 0.55, (uv.y - 0.09) * 1.95);
      float lobeDist = length(lobeP + disp * 0.38);
      float innerDark = exp(-pow(lobeDist / 0.22, 2.1)) * fgMask;
      // Sweeping diagonal iridescent flank matching the coral-pink/violet fold in the reference
      float flankCurve = (lobeDist - 0.25) * 6.5;
      float loopFlank = exp(-flankCurve * flankCurve) * fgMask * smoothstep(-0.02, 0.26, q.x);
      float lowerSweep = exp(-pow((uv.y - crestY1 * 0.58) / 0.055, 2.0)) * smoothstep(0.34, 0.86, q.x) * fgMask;

      // 2. Midground horizontal arched silk ribbon (upper-left to center-mid arch)
      float archX = clamp(q.x / 0.66, 0.0, 1.25);
      float archY = chamberTop * 0.72 - 0.048 * sin(archX * 3.14159) + 0.024 * cos(q.x * 4.8 + t * 0.42) + disp.y * 0.36;
      float ribbonDist = (uv.y - archY) * 10.5;
      float ribbon = exp(-ribbonDist * ribbonDist * 0.82) * smoothstep(0.74, 0.34, q.x);
      float ribbonHighlight = exp(-pow((uv.y - (archY + 0.026)) * 15.0, 2.0)) * smoothstep(0.66, 0.24, q.x);

      // 3. Background diagonal refractive glass prism facet (crisp 72-deg crease on the right)
      vec2 refractUv = uv + disp * 0.18;
      float prismLine = (refractUv.x - 0.57) - (refractUv.y - 0.20) * 0.31 + 0.018 * sin(t * 0.28);
      float prismRight = smoothstep(-0.007, 0.007, prismLine);
      float prismSeam = exp(-abs(prismLine) * 175.0) * smoothstep(0.14, 0.28, uv.y) * smoothstep(chamberTop + 0.08, 0.28, uv.y) * (1.0 - fgMask * 0.90);

      // Compose background prism + mid arched ribbon + foreground folded silk lobe
      float bgTone = mix(0.32 + 0.26 * uv.y, 0.78 + 0.18 * (1.0 - uv.y), prismRight);
      float midTone = mix(bgTone, 0.14, ribbon * 0.76);
      float fgTone = 0.26 + 0.46 * lowerSweep + 0.22 * exp(-pow(fold1 * 0.85, 2.0));
      float body = mix(midTone, fgTone, fgMask);

      float dispersion = clamp(loopFlank * 1.12 + lowerSweep * 0.65 + ribbon * 0.36 * smoothstep(0.24, 0.54, q.x), 0.0, 1.0);
      float ridge = clamp(prismRight * (1.0 - fgMask) * 0.68 + lowerSweep * 0.88 + ribbonHighlight * 0.65 + exp(-pow((fold1 - 0.06) * 2.5, 2.0)) * 0.52, 0.0, 1.0);
      float valleyShadow = clamp(innerDark * 0.90 + ribbon * 0.52 * (1.0 - fgMask) + prismSeam * 0.92, 0.0, 0.94);

      fluidCol = shadeIridescent(body, ridge, dispersion, valleyShadow);
      fluidCol = mix(fluidCol, uDeep * 0.20, prismSeam * 0.88);
      facetEdge = prismSeam;

      // Liquid meniscus envelope rising higher on right prism & left arch just like the reference
      float surf = chamberTop + 0.05 * sin(q.x * 3.8 + 1.1 + t * 0.36) + 0.04 * prismRight + disp.y * 0.26;
      presence = smoothstep(surf + 0.13, surf - 0.17, uv.y);
    }
    else if (uFluidType == 1) {
      /* ------------------------------------------------------------------
       * MODE 1: "ink" — Navier-Stokes High-Vorticity Marbled Pigment Plumes
       * ------------------------------------------------------------------ */
      vec2 stp = uFieldTexel * 1.5;
      vec3 dye = sampleSmooth(uField, uv, uFieldTexel).rgb;
      vec3 dyeR = sampleSmooth(uField, uv + vec2(stp.x, 0.0), uFieldTexel).rgb;
      vec3 dyeU = sampleSmooth(uField, uv + vec2(0.0, stp.y), uFieldTexel).rgb;

      float density = clamp((dye.r * 0.44 + dye.g * 0.38 + dye.b * 0.40) * 1.35, 0.0, 1.4);
      vec2 grad = vec2(
        (dyeR.r + dyeR.g) - (dye.r + dye.g),
        (dyeU.r + dyeU.g) - (dye.r + dye.g)
      ) * 9.5;
      float edge = clamp(length(grad), 0.0, 1.0);

      // Rich cobalt-sapphire core with cyan & coral-magenta vortex fronts
      float body = clamp(0.18 + dye.g * 0.58 + edge * 0.25, 0.0, 1.0);
      float ridge = clamp(pow(dye.b, 1.4) * 0.65 + edge * 0.72, 0.0, 1.0);
      float disp = clamp(edge * 0.92 + max(dye.r - dye.g, 0.0) * 0.75, 0.0, 1.0);
      float shadow = clamp((1.0 - dye.g) * 0.52 * smoothstep(0.2, 0.9, density), 0.0, 0.78);

      fluidCol = shadeIridescent(body, ridge, disp, shadow);
      float basePool = smoothstep(chamberTop * 0.85, 0.04, uv.y);
      presence = clamp(smoothstep(0.05, 0.52, density) + basePool * 0.92, 0.0, 1.0);
      presence *= smoothstep(chamberTop + 0.22, chamberTop - 0.14, uv.y);
    }
    else if (uFluidType == 2) {
      /* ------------------------------------------------------------------
       * MODE 2: "wave" — 2D Shallow-Water Ripple Tank & Chromatic Caustics
       * ------------------------------------------------------------------ */
      vec2 stepUv = uFieldTexel * 1.75;
      float hL = sampleSmooth(uField, uv - vec2(stepUv.x, 0.0), uFieldTexel).x;
      float hR = sampleSmooth(uField, uv + vec2(stepUv.x, 0.0), uFieldTexel).x;
      float hD = sampleSmooth(uField, uv - vec2(0.0, stepUv.y), uFieldTexel).x;
      float hU = sampleSmooth(uField, uv + vec2(0.0, stepUv.y), uFieldTexel).x;
      float hC = (hL + hR + hD + hU) * 0.25;
      vec2 n2 = vec2(hL - hR, hD - hU) * 11.5;
      vec3 N = normalize(vec3(n2, 1.0));

      // Chromatic Snell's-law refraction of sunlit crystal glass bands
      vec2 uvR = uv + N.xy * 0.060;
      vec2 uvG = uv + N.xy * 0.078;
      vec2 uvB = uv + N.xy * 0.098;

      float cR = pow(0.5 + 0.5 * sin(uvR.x * 13.0 + sin(uvR.y * 9.5 - t * 0.75) * 1.7), 2.8);
      float cG = pow(0.5 + 0.5 * sin(uvG.x * 13.0 + sin(uvG.y * 9.5 - t * 0.75) * 1.7), 2.8);
      float cB = pow(0.5 + 0.5 * sin(uvB.x * 13.0 + sin(uvB.y * 9.5 - t * 0.75) * 1.7), 2.8);

      vec3 poolBase = mix(uDeep, uPrimary, smoothstep(0.02, chamberTop, uvG.y * 0.9 + 0.1));
      poolBase = mix(poolBase, uSecondary, smoothstep(0.28, 0.88, uvB.x) * 0.42);

      vec3 L = normalize(vec3(-0.35, 0.58, 0.74));
      float spec = pow(max(dot(N, L), 0.0), 26.0);
      float slope = clamp(length(n2) * 0.85, 0.0, 1.0);

      fluidCol = poolBase
               + uSecondary * cG * 0.55
               + uAccent * max(cR - cB, 0.0) * 0.92 * uIridescence
               + uViolet * max(cB - cR, 0.0) * 0.78 * uIridescence
               + vec3(0.94, 0.99, 1.0) * spec * 0.78
               + uAccent * pow(slope, 2.0) * 0.36 * uIridescence;

      float waveCrest = chamberTop + hC * 0.085 + 0.025 * sin(uv.x * 5.8 + t * 0.85);
      presence = smoothstep(waveCrest + 0.11, waveCrest - 0.15, uv.y);
    }
    else if (uFluidType == 3) {
      /* ------------------------------------------------------------------
       * MODE 3: "ferro" — Magnetic Capillary Viscous Liquid-Glass Lobes
       * Exact central-difference SDF normals (zero 2x2 dFdx blockiness!)
       * ------------------------------------------------------------------ */
      vec2 vel = sampleSmooth(uVelocity, uv, uFieldTexel).xy;
      float d = evalFerroSdf(uv, chamberTop, t, vel);
      float inside = clamp(-d / (0.28 * uAspect), 0.0, 1.0);
      float dome = sqrt(max(inside * (2.0 - inside), 0.0));

      vec2 eps = vec2(0.006, 0.006);
      float dRx = evalFerroSdf(uv + vec2(eps.x, 0.0), chamberTop, t, vel);
      float dLx = evalFerroSdf(uv - vec2(eps.x, 0.0), chamberTop, t, vel);
      float dUy = evalFerroSdf(uv + vec2(0.0, eps.y), chamberTop, t, vel);
      float dDy = evalFerroSdf(uv - vec2(0.0, eps.y), chamberTop, t, vel);

      // Continuous SDF gradient extends deep inside coalesced liquid so internal lobes gleam in 3D
      vec2 grad = vec2(dRx - dLx, dUy - dDy) / (2.0 * eps.x * uAspect);
      vec3 N = normalize(vec3(grad * (1.35 - inside * 0.65), 1.0));
      float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 1.8);
      vec3 R = reflect(vec3(0.0, 0.0, -1.0), N);

      // Studio softbox reflection bands across curved ferro-glass domes
      float studioStrip1 = exp(-pow((R.y - 0.38 + R.x * 0.35) * 4.2, 2.0));
      float studioStrip2 = exp(-pow((R.x + 0.42 - R.y * 0.25) * 5.0, 2.0));
      float internalWave = 0.5 + 0.5 * sin(grad.x * 3.4 - grad.y * 2.8 + uv.x * 4.5 - t * 0.5);

      fluidCol = shadeIridescent(
        clamp(0.22 + internalWave * 0.52 + studioStrip2 * 0.38, 0.0, 1.0),
        studioStrip1 * 1.1 + studioStrip2 * 0.55,
        clamp(fresnel * 1.35 + exp(-pow((inside - 0.24) * 5.0, 2.0)) * 0.72, 0.0, 1.0),
        clamp((1.0 - dome) * 0.42 + (1.0 - internalWave) * 0.35, 0.0, 0.76)
      );
      fluidCol += mix(uSecondary, vec3(1.0), 0.72) * pow(studioStrip1, 2.0) * 0.78;
      presence = smoothstep(0.010, -0.014, d / uAspect);
    }
    else {
      /* ------------------------------------------------------------------
       * MODE 4: "caustic" — Zero-Iteration Curl-Vortex Caustic Curtains
       * Ultra-featherweight mode (<0.04ms GPU, zero simulation FBO steps)
       * ------------------------------------------------------------------ */
      vec2 p = uv;
      // Analytical cursor vortex wake deflection
      for (int k = 0; k < 2; k++) {
        vec4 vort = (k == 0) ? uVortexA : uVortexB;
        vec2 dv = (p - vort.xy) * vec2(1.0, 1.0 / uAspect);
        float w = exp(-dot(dv, dv) / 0.028);
        vec2 swirl = vec2(-dv.y, dv.x) * (vort.z * 2.2) + vort.zw * 0.32;
        p -= swirl * w;
      }

      // Bi-directional divergence-free spectral wave sheets
      float s1 = sin(p.x * 5.4 + sin(p.y * 4.2 - t * 0.52) * 1.5 + t * 0.34);
      float s2 = cos(p.x * 3.8 - p.y * 5.1 + cos(p.x * 2.9 + t * 0.44) * 1.4 - t * 0.28);
      float caustic = pow(clamp(1.0 - abs(s1 + s2 * 0.65) * 0.68, 0.0, 1.0), 2.4);
      float dispersion = clamp(exp(-pow((s1 - s2) * 1.6, 2.0)) * 0.95, 0.0, 1.0);

      fluidCol = shadeIridescent(0.45 + 0.42 * s2, caustic, dispersion, (1.0 - caustic) * 0.48);
      float crest = chamberTop + 0.065 * sin(p.x * 4.0 + t * 0.45) + 0.035 * s1;
      presence = smoothstep(crest + 0.14, crest - 0.18, uv.y);
    }

    // Blend fluid softly over the card's base pearl/obsidian body before optical frost pyramid
    vec3 outCol = mix(uGlass, fluidCol, clamp(presence, 0.0, 1.0));
    fragColor = vec4(outCol, clamp(presence + facetEdge * 0.25, 0.0, 1.0));
  }`;

  // 10. Dual-Kawase Progressive Blur Downsample Pass (builds multi-scale frosted glass scatter pyramid)
  const FRAG_BLUR = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uSource;
  uniform vec2 uHalfTexel;
  uniform float uOffset;
  void main() {
    vec2 o = uHalfTexel * uOffset;
    vec4 sum = texture(uSource, vUv) * 4.0;
    sum += texture(uSource, clamp(vUv - o, uHalfTexel, 1.0 - uHalfTexel));
    sum += texture(uSource, clamp(vUv + o, uHalfTexel, 1.0 - uHalfTexel));
    sum += texture(uSource, clamp(vUv + vec2(o.x, -o.y), uHalfTexel, 1.0 - uHalfTexel));
    sum += texture(uSource, clamp(vUv + vec2(-o.x, o.y), uHalfTexel, 1.0 - uHalfTexel));
    fragColor = sum * 0.125;
  }`;

  // 11. Final Frosted Optical Glass Composite Pass (progressive multi-mip blur + 3D Fresnel glass cushion + bevel)
  const FRAG_COMPOSITE = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uMip0;
  uniform sampler2D uMip1;
  uniform sampler2D uMip2;
  uniform sampler2D uMip3;
  uniform vec2 uSizePx;
  uniform float uRadiusPx;
  uniform float uFrost;      // top data frost coverage (0..1)
  uniform float uBlur;       // scatter blur strength
  uniform float uBevel;      // specular rim strength
  uniform vec3 uGlass;
  uniform vec3 uGlassTop;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uAccent;
  uniform int uDark;
  uniform int uFintechRim;
  uniform vec2 uPointer;
  uniform float uPointerActive;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 px = vUv * uSizePx;
    vec2 halfSize = uSizePx * 0.5;
    float r = clamp(uRadiusPx, 2.0, min(halfSize.x, halfSize.y) - 1.0);
    float d = sdRoundBox(px - halfSize, halfSize - 1.0, r);

    // Crisp anti-aliased rounded card mask
    float alpha = 1.0 - smoothstep(-0.65, 0.65, d);
    if (alpha <= 0.002) {
      fragColor = vec4(0.0);
      return;
    }

    // Progressive frost roughness profile:
    // Bottom ~30% shows sculptural fluid folds & ripples;
    // Middle ramps smoothly across Mip1 -> Mip2 -> Mip3 wide optical scatter;
    // Upper data zone settles into smoked mineral or pearl frosted glass.
    float clearTop = clamp(1.0 - uFrost - 0.17, 0.05, 0.68);
    float frostFull = clamp(1.0 - uFrost + 0.16, clearTop + 0.15, 0.94);
    float frostRamp = smoothstep(clearTop, frostFull, vUv.y);

    // Sample multi-scale Kawase pyramid continuously according to glass roughness
    float blurLevel = clamp(frostRamp * 3.0 * uBlur, 0.0, 3.0);
    vec4 c0 = texture(uMip0, vUv);
    vec4 c1 = texture(uMip1, vUv);
    vec4 c2 = texture(uMip2, vUv);
    vec4 c3 = texture(uMip3, vUv);

    vec4 scattered = c0;
    scattered = mix(scattered, c1, clamp(blurLevel, 0.0, 1.0));
    scattered = mix(scattered, c2, clamp(blurLevel - 1.0, 0.0, 1.0));
    scattered = mix(scattered, c3, clamp(blurLevel - 2.0, 0.0, 1.0));

    // Glass body studio gradient + upward scattered fluid glow underneath frost
    vec3 fluidRgb = scattered.rgb;
    if (uFintechRim == 1) {
      // Soft filmic highlight shoulder so bioluminescent fluid stays richly saturated behind white dot numerals
      fluidRgb = fluidRgb / (1.0 + fluidRgb * 0.38) * 1.12;
    }
    vec3 glassBody = mix(uGlass, uGlassTop, smoothstep(0.16, 0.94, vUv.y));
    if (uFintechRim == 1) {
      // Subtle atmospheric cyan-lavender depth gradient inside smoked mineral glass
      float diagGlow = smoothstep(0.65, 0.0, length((vUv - vec2(0.15, 0.18)) * vec2(1.1, 0.85)));
      glassBody += uAccent * diagGlow * 0.08;
    }
    float frostVeil = pow(frostRamp, 1.18);
    float veilOpacity = (uDark == 1) ? 0.86 : 0.92;
    vec3 col = mix(fluidRgb, glassBody, frostVeil * veilOpacity);

    // 3D Internal Fresnel Glass Wall Cushion & Specular Bevel
    float innerDist = -d; // pixels from card edge inward
    vec2 edgeNormal = normalize(px - halfSize + 1e-4);
    float fluidGlow = scattered.a * (1.0 - frostRamp * 0.65);

    if (uFintechRim == 1) {
      // Thick refractive inner glass slab cushion (mint-aqua around top/right, lavender-lilac at lower-left!)
      float cornerLav = smoothstep(0.55, 0.05, vUv.x) * smoothstep(0.52, 0.02, vUv.y);
      vec3 wallTint = mix(mix(uPrimary, uSecondary, 0.55), uAccent, cornerLav * 0.82);

      float deepCushion = exp(-innerDist / (26.0 * (uSizePx.x / 368.0)));
      float midCushion  = exp(-innerDist / (8.5  * (uSizePx.x / 368.0)));
      float crispRim    = exp(-pow((innerDist - 1.1) / 1.25, 2.0));

      col += wallTint * deepCushion * 0.24 * uBevel;
      col = mix(col, mix(wallTint, vec3(0.92, 1.0, 0.98), 0.42), midCushion * 0.42 * uBevel);
      col = mix(col, mix(vec3(0.88, 1.0, 0.98), uAccent, cornerLav * 0.45), clamp(crispRim * 0.82 * uBevel, 0.0, 0.95));
    } else {
      float rim1 = exp(-pow((innerDist - 1.0) / 1.05, 2.0));
      float rim2 = exp(-pow((innerDist - 2.6) / 2.4, 2.0));
      float topLight = clamp(0.55 + 0.45 * edgeNormal.y + 0.22 * edgeNormal.x, 0.0, 1.2);

      vec3 rimColor = (uDark == 1)
        ? mix(vec3(0.45, 0.52, 0.68), uSecondary, fluidGlow * 0.65)
        : mix(vec3(1.0), mix(vec3(1.0), uSecondary, 0.35), fluidGlow * 0.6);

      float rimStrength = (uDark == 1 ? 0.48 : 0.82) * uBevel;
      col = mix(col, rimColor, clamp(rim1 * topLight * rimStrength, 0.0, 0.95));
      col += (uDark == 1 ? vec3(0.03, 0.04, 0.06) : vec3(1.0)) * rim2 * (uDark == 1 ? 0.35 : 0.14) * uBevel;
      float hairline = exp(-pow(innerDist / 0.85, 2.0));
      if (uDark == 0) {
        col = mix(col, mix(vec3(0.76, 0.75, 0.80), uPrimary, fluidGlow * 0.35), hairline * 0.20 * uBevel);
      }
    }

    // Ultra-fine optical silica micro-grain (prevents 8-bit gradient banding in smoked/pearl frost)
    float grain = (hash12(px) - 0.5) * (uDark == 1 ? 0.016 : 0.009);
    col += grain;

    // Interactive subtle specular sheen under cursor on frosted glass
    if (uPointerActive > 0.001) {
      vec2 dp = (vUv - uPointer) * vec2(uSizePx.x / max(uSizePx.y, 1.0), 1.0);
      float sheen = exp(-dot(dp, dp) / 0.09) * uPointerActive;
      col += (uDark == 1 ? uSecondary * 0.08 : vec3(0.03, 0.035, 0.045)) * sheen * (0.4 + 0.6 * frostRamp);
    }

    fragColor = vec4(clamp(col, 0.0, 1.0), alpha);
  }`;

  class SharedFluidEngine {
    constructor() {
      this.cards = new Set();
      this.running = false;
      this.lastTime = 0;
      this.avgFrameMs = 16.6;
      this.gl = null;
      this.canvas = null;
      this.ready = false;
      this.failed = false;

      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && this.hasActiveCards()) this.start();
      });
    }

    init() {
      if (this.ready || this.failed) return this.ready;
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 640;
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
      if (!gl) {
        this.failed = true;
        return false;
      }

      this.canvas = canvas;
      this.gl = gl;
      this.extFloat = gl.getExtension("EXT_color_buffer_float");
      this.extLinear = gl.getExtension("OES_texture_float_linear");

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      try {
        this.progs = {
          advect: this.createProgram(VERT_QUAD, FRAG_ADVECT),
          splat: this.createProgram(VERT_QUAD, FRAG_SPLAT),
          curl: this.createProgram(VERT_QUAD, FRAG_CURL),
          vorticity: this.createProgram(VERT_QUAD, FRAG_VORTICITY),
          divergence: this.createProgram(VERT_QUAD, FRAG_DIVERGENCE),
          pressure: this.createProgram(VERT_QUAD, FRAG_PRESSURE),
          gradient: this.createProgram(VERT_QUAD, FRAG_GRADIENT),
          wave: this.createProgram(VERT_QUAD, FRAG_WAVE),
          synth: this.createProgram(VERT_QUAD, FRAG_FLUID_SYNTH),
          blur: this.createProgram(VERT_QUAD, FRAG_BLUR),
          composite: this.createProgram(VERT_QUAD, FRAG_COMPOSITE),
        };
      } catch (err) {
        console.error("[fluid-glass] Shader compilation error:", err);
        this.failed = true;
        return false;
      }

      this.pyramidW = 0;
      this.pyramidH = 0;
      this.mips = [];
      this.ready = true;
      return true;
    }

    compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(info);
      }
      return sh;
    }

    createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this.compile(gl.VERTEX_SHADER, vsSrc);
      const fs = this.compile(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog));
      }
      const uniforms = {};
      const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(prog, i);
        uniforms[info.name] = gl.getUniformLocation(prog, info.name);
      }
      return { prog, u: uniforms };
    }

    createFBO(w, h, useFloat, linear = true) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const canFloat = useFloat && !!this.extFloat;
      const filter = linear && (!canFloat || !!this.extLinear) ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      if (canFloat) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      if (!ok && canFloat) {
        // Graceful fallback if float FBO incomplete on unusual driver
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(tex);
        return this.createFBO(w, h, false, true);
      }
      return { tex, fbo, w, h };
    }

    createPingPong(w, h, useFloat = true) {
      return {
        read: this.createFBO(w, h, useFloat, true),
        write: this.createFBO(w, h, useFloat, true),
        swap() {
          const tmp = this.read;
          this.read = this.write;
          this.write = tmp;
        },
      };
    }

    initCardState(simRes) {
      if (!this.init()) return null;
      const n = clamp(Math.round(simRes || 128), 64, 192);
      const state = {
        n,
        vel: this.createPingPong(n, n, true),
        field: this.createPingPong(n, n, true), // silk warp OR ink dye OR wave height/vel
        curl: this.createFBO(n, n, true, false),
        div: this.createFBO(n, n, true, false),
        pressure: this.createPingPong(n, n, true),
        initializedMode: -1,
      };
      this.resetCardField(state, 0);
      return state;
    }

    resetCardField(state, modeIdx) {
      if (!state || !this.gl) return;
      const gl = this.gl;
      const n = state.n;
      const data = new Float32Array(n * n * 4);
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4;
          const u = (x + 0.5) / n;
          const v = (y + 0.5) / n;
          if (modeIdx === 0) {
            // Silk: initialize Lagrangian coordinates to rest UV + gentle pre-folded organic wave
            data[i] = u + 0.03 * Math.sin(v * 6.0 + 0.5);
            data[i + 1] = v + 0.025 * Math.cos(u * 5.0 - 0.4);
            data[i + 2] = 0;
            data[i + 3] = 0;
          } else if (modeIdx === 1) {
            // Ink: pre-seed rich stratified marbled pigment pool in bottom 42%
            const pool = clamp((0.44 - v) * 3.2, 0, 1);
            data[i] = pool * (0.55 + 0.45 * Math.sin(u * 7.0));
            data[i + 1] = pool * (0.50 + 0.50 * Math.cos(u * 5.5 + 1.2));
            data[i + 2] = pool * (0.45 + 0.45 * Math.sin(u * 9.0 + 2.4));
            data[i + 3] = 1;
          } else {
            data[i] = 0;
            data[i + 1] = 0;
            data[i + 2] = 0;
            data[i + 3] = 1;
          }
        }
      }

      const upload = (target) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, n, n);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (this.extFloat) {
          gl.bindTexture(gl.TEXTURE_2D, target.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, data);
        }
      };

      upload(state.field.read);
      upload(state.field.write);
      for (const buf of [state.vel.read, state.vel.write, state.pressure.read, state.pressure.write, state.curl, state.div]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, buf.fbo);
        gl.viewport(0, 0, n, n);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      state.initializedMode = modeIdx;
    }

    destroyCardState(state) {
      if (!state || !this.gl) return;
      const gl = this.gl;
      const kill = (b) => {
        if (!b) return;
        gl.deleteFramebuffer(b.fbo);
        gl.deleteTexture(b.tex);
      };
      kill(state.vel.read);
      kill(state.vel.write);
      kill(state.field.read);
      kill(state.field.write);
      kill(state.pressure.read);
      kill(state.pressure.write);
      kill(state.curl);
      kill(state.div);
    }

    ensurePyramid(w, h) {
      const m0w = clamp(Math.round(w * 0.65), 128, 640);
      const m0h = clamp(Math.round(h * 0.65), 128, 768);
      if (Math.abs(m0w - this.pyramidW) < 24 && Math.abs(m0h - this.pyramidH) < 24 && this.mips.length === 4) {
        return;
      }
      const gl = this.gl;
      for (const m of this.mips) {
        gl.deleteFramebuffer(m.fbo);
        gl.deleteTexture(m.tex);
      }
      this.pyramidW = m0w;
      this.pyramidH = m0h;
      this.mips = [
        this.createFBO(m0w, m0h, false, true),
        this.createFBO(Math.max(32, m0w >> 1), Math.max(32, m0h >> 1), false, true),
        this.createFBO(Math.max(16, m0w >> 2), Math.max(16, m0h >> 2), false, true),
        this.createFBO(Math.max(8, m0w >> 3), Math.max(8, m0h >> 3), false, true),
      ];
    }

    bindTex(unit, tex) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }

    drawQuad(targetFbo, w, h) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    stepPhysics(card, dt, jacobiIters) {
      const gl = this.gl;
      const st = card._sim;
      if (!st) return;

      const modeIdx = Math.max(0, FLUID_MODES.indexOf(card._cfg.fluid));
      if (st.initializedMode !== modeIdx) {
        this.resetCardField(st, modeIdx);
      }

      // Featherweight caustic mode needs zero FBO simulation passes!
      if (modeIdx === 4) return;

      const n = st.n;
      const texel = 1.0 / n;
      const aspect = Math.max(0.35, card._height / Math.max(card._width, 1));
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.vao);

      if (modeIdx === 2) {
        // 2D Shallow-Water Wave PDE (2 substeps for crisp dispersive ripples)
        const p = this.progs.wave;
        gl.useProgram(p.prog);
        gl.uniform2f(p.u.uTexel, texel, texel);
        gl.uniform1f(p.u.uTime, card._simTime);
        gl.uniform1f(p.u.uSpeed, card._cfg.speed);
        gl.uniform1f(p.u.uAspect, aspect);
        gl.uniform2f(p.u.uPointer, card._ptr.x, card._ptr.y);
        gl.uniform2f(p.u.uPointerDelta, card._ptr.dx * card._cfg.reactivity, card._ptr.dy * card._cfg.reactivity);
        gl.uniform1f(p.u.uPointerActive, card._ptr.active);
        gl.uniform2f(p.u.uTilt, card._tilt.x, card._tilt.y);
        gl.uniform1f(p.u.uSeed, card._seed);

        for (let sub = 0; sub < 2; sub++) {
          this.bindTex(0, st.field.read.tex);
          gl.uniform1i(p.u.uWave, 0);
          gl.uniform1f(p.u.uPulse, sub === 0 ? card._ptr.pulse : 0.0);
          this.drawQuad(st.field.write.fbo, n, n);
          st.field.swap();
        }
        card._ptr.pulse *= 0.5;
        return;
      }

      // Modes 0 (silk), 1 (ink), 3 (ferro): Compact GPU Navier-Stokes
      // Step A: Advect velocity
      {
        const p = this.progs.advect;
        gl.useProgram(p.prog);
        this.bindTex(0, st.vel.read.tex);
        this.bindTex(1, st.vel.read.tex);
        gl.uniform1i(p.u.uVelocity, 0);
        gl.uniform1i(p.u.uSource, 1);
        gl.uniform2f(p.u.uTexel, texel, texel);
        gl.uniform1f(p.u.uDt, dt);
        gl.uniform1f(p.u.uDissipation, modeIdx === 1 ? 0.992 : 0.985);
        gl.uniform1i(p.u.uIsWarp, 0);
        this.drawQuad(st.vel.write.fbo, n, n);
        st.vel.swap();
      }

      // Step B: Inject autonomous buoyancy & live cursor velocity splat
      {
        const p = this.progs.splat;
        gl.useProgram(p.prog);
        this.bindTex(0, st.vel.read.tex);
        gl.uniform1i(p.u.uTarget, 0);
        gl.uniform1i(p.u.uMode, 0);
        gl.uniform1i(p.u.uFluidType, modeIdx);
        gl.uniform1f(p.u.uTime, card._simTime);
        gl.uniform1f(p.u.uDt, dt);
        gl.uniform1f(p.u.uAspect, aspect);
        gl.uniform1f(p.u.uSpeed, card._cfg.speed);
        gl.uniform2f(p.u.uPointer, card._ptr.x, card._ptr.y);
        gl.uniform2f(p.u.uPointerDelta, card._ptr.dx * card._cfg.reactivity, card._ptr.dy * card._cfg.reactivity);
        gl.uniform1f(p.u.uPointerActive, card._ptr.active);
        gl.uniform2f(p.u.uTilt, card._tilt.x, card._tilt.y);
        gl.uniform1f(p.u.uSeed, card._seed);
        this.drawQuad(st.vel.write.fbo, n, n);
        st.vel.swap();
      }

      // Step C: Curl + Vorticity confinement
      {
        const pc = this.progs.curl;
        gl.useProgram(pc.prog);
        this.bindTex(0, st.vel.read.tex);
        gl.uniform1i(pc.u.uVelocity, 0);
        gl.uniform2f(pc.u.uTexel, texel, texel);
        this.drawQuad(st.curl.fbo, n, n);

        const pv = this.progs.vorticity;
        gl.useProgram(pv.prog);
        this.bindTex(0, st.vel.read.tex);
        this.bindTex(1, st.curl.tex);
        gl.uniform1i(pv.u.uVelocity, 0);
        gl.uniform1i(pv.u.uCurl, 1);
        gl.uniform2f(pv.u.uTexel, texel, texel);
        gl.uniform1f(pv.u.uCurlStrength, modeIdx === 1 ? 22.0 : 11.5);
        gl.uniform1f(pv.u.uDt, dt);
        this.drawQuad(st.vel.write.fbo, n, n);
        st.vel.swap();
      }

      // Step D: Divergence + Jacobi Pressure Projection
      {
        const pd = this.progs.divergence;
        gl.useProgram(pd.prog);
        this.bindTex(0, st.vel.read.tex);
        gl.uniform1i(pd.u.uVelocity, 0);
        gl.uniform2f(pd.u.uTexel, texel, texel);
        this.drawQuad(st.div.fbo, n, n);

        const pp = this.progs.pressure;
        gl.useProgram(pp.prog);
        gl.uniform2f(pp.u.uTexel, texel, texel);
        this.bindTex(1, st.div.tex);
        gl.uniform1i(pp.u.uDivergence, 1);
        gl.uniform1i(pp.u.uPressure, 0);
        for (let i = 0; i < jacobiIters; i++) {
          this.bindTex(0, st.pressure.read.tex);
          this.drawQuad(st.pressure.write.fbo, n, n);
          st.pressure.swap();
        }

        const pg = this.progs.gradient;
        gl.useProgram(pg.prog);
        this.bindTex(0, st.pressure.read.tex);
        this.bindTex(1, st.vel.read.tex);
        gl.uniform1i(pg.u.uPressure, 0);
        gl.uniform1i(pg.u.uVelocity, 1);
        gl.uniform2f(pg.u.uTexel, texel, texel);
        this.drawQuad(st.vel.write.fbo, n, n);
        st.vel.swap();
      }

      // Step E: Advect warp sheet (silk) or marbled dye field (ink)
      if (modeIdx === 0) {
        const pa = this.progs.advect;
        gl.useProgram(pa.prog);
        this.bindTex(0, st.vel.read.tex);
        this.bindTex(1, st.field.read.tex);
        gl.uniform1i(pa.u.uVelocity, 0);
        gl.uniform1i(pa.u.uSource, 1);
        gl.uniform2f(pa.u.uTexel, texel, texel);
        gl.uniform1f(pa.u.uDt, dt * 0.65);
        gl.uniform1f(pa.u.uDissipation, 0.988); // gentle elastic relaxation so silk never tears
        gl.uniform1i(pa.u.uIsWarp, 1);
        this.drawQuad(st.field.write.fbo, n, n);
        st.field.swap();
      } else if (modeIdx === 1) {
        const ps = this.progs.splat;
        gl.useProgram(ps.prog);
        this.bindTex(0, st.field.read.tex);
        gl.uniform1i(ps.u.uTarget, 0);
        gl.uniform1i(ps.u.uMode, 1);
        gl.uniform1i(ps.u.uFluidType, modeIdx);
        gl.uniform1f(ps.u.uTime, card._simTime);
        gl.uniform1f(ps.u.uDt, dt);
        gl.uniform1f(ps.u.uAspect, aspect);
        gl.uniform1f(ps.u.uSpeed, card._cfg.speed);
        gl.uniform2f(ps.u.uPointer, card._ptr.x, card._ptr.y);
        gl.uniform2f(ps.u.uPointerDelta, card._ptr.dx * card._cfg.reactivity, card._ptr.dy * card._cfg.reactivity);
        gl.uniform1f(ps.u.uPointerActive, card._ptr.active);
        gl.uniform2f(ps.u.uTilt, card._tilt.x, card._tilt.y);
        gl.uniform1f(ps.u.uSeed, card._seed);
        this.drawQuad(st.field.write.fbo, n, n);
        st.field.swap();

        const pa = this.progs.advect;
        gl.useProgram(pa.prog);
        this.bindTex(0, st.vel.read.tex);
        this.bindTex(1, st.field.read.tex);
        gl.uniform1i(pa.u.uVelocity, 0);
        gl.uniform1i(pa.u.uSource, 1);
        gl.uniform2f(pa.u.uTexel, texel, texel);
        gl.uniform1f(pa.u.uDt, dt * 0.85);
        gl.uniform1f(pa.u.uDissipation, 0.993);
        gl.uniform1i(pa.u.uIsWarp, 0);
        this.drawQuad(st.field.write.fbo, n, n);
        st.field.swap();
      }
    }

    renderCard(card) {
      const gl = this.gl;
      const st = card._sim;
      if (!st || card._pixelW < 4 || card._pixelH < 4) return;

      const w = card._pixelW;
      const h = card._pixelH;
      if (this.canvas.width < w || this.canvas.height < h) {
        this.canvas.width = Math.max(this.canvas.width, w);
        this.canvas.height = Math.max(this.canvas.height, h);
      }

      this.ensurePyramid(w, h);
      const colors = card._resolvedColors;
      const modeIdx = Math.max(0, FLUID_MODES.indexOf(card._cfg.fluid));
      const aspect = Math.max(0.35, card._height / Math.max(card._width, 1));

      // 1. Synthesize crisp fluid optics into Mip0
      {
        const p = this.progs.synth;
        gl.useProgram(p.prog);
        this.bindTex(0, st.field.read.tex);
        this.bindTex(1, st.vel.read.tex);
        gl.uniform1i(p.u.uField, 0);
        gl.uniform1i(p.u.uVelocity, 1);
        gl.uniform1i(p.u.uFluidType, modeIdx);
        gl.uniform2f(p.u.uFieldTexel, 1.0 / st.n, 1.0 / st.n);
        gl.uniform1f(p.u.uTime, card._simTime);
        gl.uniform1f(p.u.uSpeed, card._cfg.speed);
        gl.uniform1f(p.u.uAspect, aspect);
        gl.uniform1f(p.u.uFrost, card._cfg.frost);
        gl.uniform1f(p.u.uIridescence, card._cfg.iridescence);
        gl.uniform2f(p.u.uPointer, card._ptr.x, card._ptr.y);
        gl.uniform1f(p.u.uPointerActive, card._ptr.active);
        gl.uniform4f(p.u.uVortexA, card._vortA[0], card._vortA[1], card._vortA[2], card._vortA[3]);
        gl.uniform4f(p.u.uVortexB, card._vortB[0], card._vortB[1], card._vortB[2], card._vortB[3]);
        gl.uniform3fv(p.u.uGlass, colors.glass);
        gl.uniform3fv(p.u.uDeep, colors.deep);
        gl.uniform3fv(p.u.uPrimary, colors.primary);
        gl.uniform3fv(p.u.uSecondary, colors.secondary);
        gl.uniform3fv(p.u.uAccent, colors.accent);
        gl.uniform3fv(p.u.uViolet, colors.violet);
        gl.uniform1f(p.u.uSeed, card._seed);
        this.drawQuad(this.mips[0].fbo, this.mips[0].w, this.mips[0].h);
      }

      // 2. Build 3-stage Dual-Kawase progressive frosted-glass scatter pyramid
      {
        const pb = this.progs.blur;
        gl.useProgram(pb.prog);
        gl.uniform1i(pb.u.uSource, 0);
        const offsets = [1.35, 1.85, 2.35];
        for (let i = 0; i < 3; i++) {
          const src = this.mips[i];
          const dst = this.mips[i + 1];
          this.bindTex(0, src.tex);
          gl.uniform2f(pb.u.uHalfTexel, 0.5 / src.w, 0.5 / src.h);
          gl.uniform1f(pb.u.uOffset, offsets[i]);
          this.drawQuad(dst.fbo, dst.w, dst.h);
        }
      }

      // 3. Final optical frosted-glass + specular 3D bevel composite into top-left of shared canvas
      {
        const pc = this.progs.composite;
        gl.useProgram(pc.prog);
        for (let i = 0; i < 4; i++) {
          this.bindTex(i, this.mips[i].tex);
          gl.uniform1i(pc.u[`uMip${i}`], i);
        }
        gl.uniform2f(pc.u.uSizePx, w, h);
        gl.uniform1f(pc.u.uRadiusPx, card._cfg.radius * card._dpr);
        gl.uniform1f(pc.u.uFrost, card._cfg.frost);
        gl.uniform1f(pc.u.uBlur, card._cfg.blur);
        gl.uniform1f(pc.u.uBevel, card._cfg.bevel);
        gl.uniform3fv(pc.u.uGlass, colors.glass);
        gl.uniform3fv(pc.u.uGlassTop, colors.glassTop);
        gl.uniform3fv(pc.u.uPrimary, colors.primary);
        gl.uniform3fv(pc.u.uSecondary, colors.secondary);
        gl.uniform3fv(pc.u.uAccent, colors.accent);
        gl.uniform1i(pc.u.uDark, colors.dark ? 1 : 0);
        gl.uniform1i(pc.u.uFintechRim, colors.fintechRim ? 1 : 0);
        gl.uniform2f(pc.u.uPointer, card._ptr.x, card._ptr.y);
        gl.uniform1f(pc.u.uPointerActive, card._ptr.active);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // Place viewport at top-left of shared WebGL canvas so 2D drawImage(0,0,w,h) aligns 1:1
        gl.viewport(0, this.canvas.height - h, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, this.canvas.height - h, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      }

      // 4. GPU-composited texture copy to this card's lightweight 2D canvas
      const ctx = card._ctx2d;
      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(this.canvas, 0, 0, w, h, 0, 0, w, h);
      }
    }

    hasActiveCards() {
      if (document.hidden) return false;
      for (const c of this.cards) {
        if (c._visible && !c._frozen) return true;
      }
      return false;
    }

    register(card) {
      this.cards.add(card);
      this.start();
    }

    unregister(card) {
      this.cards.delete(card);
    }

    start() {
      if (this.running || !this.hasActiveCards()) return;
      this.running = true;
      this.lastTime = performance.now();
      requestAnimationFrame((now) => this.tick(now));
    }

    tick(now) {
      if (!this.hasActiveCards()) {
        this.running = false;
        return;
      }

      const rawMs = Math.max(1, now - this.lastTime);
      this.lastTime = now;
      this.avgFrameMs = this.avgFrameMs * 0.9 + Math.min(rawMs, 60) * 0.1;
      const dt = Math.min(rawMs / 1000, 0.033);

      // Adaptive frame-budget governor: lowers Jacobi iterations automatically on busy/many-card pages
      const activeCount = Array.from(this.cards).filter((c) => c._visible && !c._frozen).length;
      const jacobiIters = this.avgFrameMs > 23 || activeCount > 6 ? 5 : 10;

      for (const card of this.cards) {
        if (!card._visible || card._frozen) continue;
        card._advanceInteractive(dt);
        this.stepPhysics(card, dt, jacobiIters);
        this.renderCard(card);
      }

      requestAnimationFrame((t) => this.tick(t));
    }
  }

  const ENGINE = new SharedFluidEngine();

  /* ==========================================================================
   * <fluid-glass> Custom Element
   * ========================================================================== */
  const OBSERVED_ATTRS = [
    "fluid",
    "palette",
    "numerals",
    "label",
    "badge",
    "action",
    "value",
    "sublabel",
    "right-value",
    "right-sublabel",
    "bottom-label",
    "bottom-value",
    "bottom-right-label",
    "bottom-right-value",
    "orbital",
    "delta",
    "caption",
    "frost",
    "blur",
    "speed",
    "reactivity",
    "iridescence",
    "radius",
    "bevel",
    "tilt",
    "ui",
    "src",
    "glass-color",
    "primary-color",
    "secondary-color",
    "accent-color",
  ];

  class FluidGlassElement extends HTMLElement {
    static get observedAttributes() {
      return OBSERVED_ATTRS;
    }

    constructor() {
      super();
      this.attachShadow({ mode: "open" });

      this._cfg = { ...DEFAULTS };
      this._cardsData = [];
      this._activeCardIdx = 0;
      this._seed = Math.round((Math.random() * 1000) * 100) / 100;
      this._simTime = 0;
      this._visible = true;
      this._frozen = false;
      this._width = 368;
      this._height = 528;
      this._dpr = 1;
      this._pixelW = 368;
      this._pixelH = 528;

      this._ptr = { x: 0.5, y: 0.28, tx: 0.5, ty: 0.28, dx: 0, dy: 0, active: 0, targetActive: 0, pulse: 0 };
      this._tilt = { x: 0, y: 0, tx: 0, ty: 0 };
      this._vortA = [0.35, 0.28, 0, 0];
      this._vortB = [0.65, 0.24, 0, 0];
      this._vortToggle = 0;

      this._buildShadowDOM();
    }

    _buildShadowDOM() {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: inline-block;
            position: relative;
            width: var(--fg-width, 368px);
            height: var(--fg-height, 528px);
            box-sizing: border-box;
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", Roboto, sans-serif;
            -webkit-font-smoothing: antialiased;
            user-select: none;
            perspective: 1100px;
          }
          :host([page]) {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 28px;
            width: 100%;
            min-height: 100vh;
            padding: 36px 24px;
            background: var(--fg-page-glow, var(--fg-page-bg, #051314));
            transition: background 0.35s ease;
          }
          .stage {
            display: flex;
            flex-wrap: wrap;
            gap: 24px;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 100%;
          }
          :host([page]) .stage {
            width: auto;
            height: auto;
            max-width: 1180px;
          }
          .card-shell {
            position: relative;
            width: 100%;
            height: 100%;
            border-radius: var(--fg-radius, 38px);
            box-shadow: var(--fg-shadow, 0 32px 70px -18px rgba(0, 0, 0, 0.68), 0 6px 20px rgba(0, 0, 0, 0.42));
            transform-style: preserve-3d;
            will-change: transform;
            overflow: hidden;
            cursor: default;
          }
          :host([page]) .card-shell {
            width: var(--fg-card-w, 368px);
            height: var(--fg-card-h, 528px);
          }
          canvas.fg-canvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            display: block;
            pointer-events: none;
            z-index: 1;
          }
          .fg-content {
            position: relative;
            z-index: 2;
            box-sizing: border-box;
            width: 100%;
            height: 100%;
            padding: var(--fg-padding, 30px 30px 28px);
            display: flex;
            flex-direction: column;
            color: var(--fg-text, #f2fbfa);
            pointer-events: auto;
          }
          #defaultData {
            display: flex;
            flex-direction: column;
            flex: 1;
            width: 100%;
            height: 100%;
          }
          .fg-top-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 22px;
          }
          .fg-label {
            font-size: 16.5px;
            font-weight: 420;
            letter-spacing: -0.012em;
            color: var(--fg-subtext, #d4eae7);
            line-height: 1.25;
          }
          .fg-action-btn {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background: #ffffff;
            color: #0b1819;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
            flex-shrink: 0;
          }
          .fg-pill {
            display: inline-flex;
            align-items: center;
            padding: 5px 14px;
            border-radius: 999px;
            font-size: 12.5px;
            font-weight: 500;
            letter-spacing: -0.01em;
            color: var(--fg-muted, #84a5a2);
            background: var(--fg-pill-bg, rgba(255,255,255,0.08));
            border: 1px solid var(--fg-pill-border, rgba(180,255,245,0.28));
            box-shadow: 0 0 0 1px var(--fg-pill-ring, rgba(0,0,0,0.35)), inset 0 1px 0 rgba(255,255,255,0.22);
            backdrop-filter: blur(8px);
            white-space: nowrap;
          }
          .fg-split-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 16px;
            margin-top: 8px;
          }
          .fg-split-col-right {
            text-align: right;
            display: flex;
            flex-direction: column;
            align-items: flex-end;
          }
          .fg-dot-svg {
            display: block;
            overflow: visible;
            filter: drop-shadow(0 2px 10px rgba(3, 20, 22, 0.45));
          }
          .fg-sub {
            margin-top: 9px;
            font-size: 13.5px;
            font-weight: 400;
            letter-spacing: -0.005em;
            color: var(--fg-muted, #84a5a2);
          }
          .fg-orbital-wrap {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 150px;
            margin: 8px 0;
          }
          .fg-orbital-svg {
            width: 196px;
            height: 196px;
            overflow: visible;
          }
          .fg-bottom-split {
            margin-top: auto;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 16px;
          }
          .fg-bottom-label {
            font-size: 13.5px;
            font-weight: 420;
            color: var(--fg-subtext, #d8efec);
            opacity: 0.88;
            margin-bottom: 10px;
            text-shadow: 0 1px 8px rgba(3, 20, 22, 0.55);
          }
          .fg-mid-zone {
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: center;
            gap: 14px;
            margin: 12px 0;
          }
          .fg-chart-svg {
            width: 100%;
            height: 76px;
            overflow: visible;
          }
          .fg-meter-wrap {
            display: flex;
            flex-direction: column;
            gap: 8px;
          }
          .fg-meter-head {
            display: flex;
            justify-content: space-between;
            font-size: 12px;
            color: var(--fg-muted, #8cb0ad);
          }
          .fg-meter-svg {
            width: 100%;
            height: 30px;
            overflow: visible;
          }
          .fg-value-row {
            display: flex;
            align-items: baseline;
            gap: 10px;
            margin: 2px 0 14px;
          }
          .fg-value {
            font-size: var(--fg-value-size, 68px);
            font-weight: 600;
            letter-spacing: -0.046em;
            line-height: 1.0;
            color: var(--fg-text, #f2fbfa);
            font-variant-numeric: tabular-nums;
          }
          .fg-delta {
            font-size: 13px;
            font-weight: 600;
            padding: 3px 9px;
            border-radius: 999px;
            background: rgba(25, 230, 199, 0.16);
            color: #4dfce0;
          }
          :host(:not([dark-ui])) .fg-delta {
            background: rgba(16, 185, 129, 0.13);
            color: #059669;
          }
          .fg-caption {
            margin: 0;
            font-size: 15px;
            font-weight: 430;
            line-height: 1.45;
            letter-spacing: -0.012em;
            color: var(--fg-subtext, #d4eae7);
            max-width: 31ch;
          }
          .fg-muted {
            color: var(--fg-muted, #84a5a2);
          }
          .fg-spark {
            margin-top: 14px;
            width: 100%;
            height: 36px;
            overflow: visible;
          }
          .fg-rows {
            margin-top: 14px;
            display: flex;
            flex-direction: column;
            gap: 7px;
            font-size: 13.5px;
          }
          .fg-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 6px;
            border-bottom: 1px solid rgba(128, 130, 145, 0.13);
          }
          .fg-row:last-child { border-bottom: none; }
          .fg-row-k {
            color: var(--fg-subtext, #d8efec);
            opacity: 0.88;
            text-shadow: 0 1px 8px rgba(0, 0, 0, 0.52);
          }
          .fg-row-v {
            font-weight: 600;
            color: var(--fg-text, #f6fffd);
            font-variant-numeric: tabular-nums;
            text-shadow: 0 1px 8px rgba(0, 0, 0, 0.52);
          }

          /* Minimal floating switcher UI tucked cleanly beneath cards in standalone page mode */
          .fg-hud {
            position: relative;
            display: none;
            align-items: center;
            gap: 4px;
            padding: 5px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.66);
            border: 1px solid rgba(255, 255, 255, 0.88);
            box-shadow: 0 10px 30px rgba(18, 18, 28, 0.10), 0 0 0 1px rgba(20, 20, 32, 0.05);
            backdrop-filter: blur(14px);
            z-index: 20;
          }
          :host([dark-ui]) .fg-hud {
            background: rgba(24, 27, 38, 0.78);
            border-color: rgba(255, 255, 255, 0.12);
          }
          .fg-hud.visible { display: inline-flex; }
          .fg-btn {
            appearance: none;
            border: 0;
            background: transparent;
            padding: 6px 13px;
            border-radius: 999px;
            font: inherit;
            font-size: 12.5px;
            font-weight: 500;
            letter-spacing: -0.01em;
            color: #5c5e69;
            cursor: pointer;
            transition: background 0.18s ease, color 0.18s ease;
          }
          :host([dark-ui]) .fg-btn { color: #9ca3b8; }
          .fg-btn:hover { color: #16171d; }
          :host([dark-ui]) .fg-btn:hover { color: #ffffff; }
          .fg-btn.active {
            background: #17181f;
            color: #ffffff;
            box-shadow: 0 2px 8px rgba(0,0,0,0.14);
          }
          :host([dark-ui]) .fg-btn.active {
            background: #f2f4fa;
            color: #11131a;
          }
          .fg-sep {
            width: 1px;
            height: 16px;
            background: rgba(120, 122, 136, 0.24);
            margin: 0 3px;
          }
        </style>
        <div class="stage" part="stage">
          <div class="card-shell" part="card">
            <canvas class="fg-canvas" part="canvas"></canvas>
            <div class="fg-content" part="content">
              <slot id="userSlot"></slot>
              <div id="defaultData"></div>
            </div>
          </div>
        </div>
        <div class="fg-hud" id="hud" part="hud"></div>
      `;

      this._stageEl = this.shadowRoot.querySelector(".stage");
      this._shellEl = this.shadowRoot.querySelector(".card-shell");
      this._canvasEl = this.shadowRoot.querySelector("canvas.fg-canvas");
      this._ctx2d = this._canvasEl.getContext("2d");
      this._slotEl = this.shadowRoot.getElementById("userSlot");
      this._dataEl = this.shadowRoot.getElementById("defaultData");
      this._hudEl = this.shadowRoot.getElementById("hud");

      this._slotEl.addEventListener("slotchange", () => this._syncSlotVisibility());
      this._bindInteractions();
    }

    connectedCallback() {
      this._readPayloadAndParams();
      this._resolveColors();
      this._sim = ENGINE.initCardState(this._cfg.simRes);
      this._renderDataTemplate();
      this._renderHud();
      this._setupObservers();
      this._measure();

      if (this._freezeSpec) {
        this._runDeterministicFreeze(this._freezeSpec);
      } else {
        // Warm-start 22 frames so fluid is immediately lush on first paint
        for (let i = 0; i < 22; i++) {
          this._simTime += 1 / 60;
          ENGINE.stepPhysics(this, 1 / 60, 8);
        }
        ENGINE.renderCard(this);
        ENGINE.register(this);
      }
    }

    disconnectedCallback() {
      ENGINE.unregister(this);
      if (this._ro) this._ro.disconnect();
      if (this._io) this._io.disconnect();
      if (this._sim) {
        ENGINE.destroyCardState(this._sim);
        this._sim = null;
      }
    }

    attributeChangedCallback(name, oldVal, newVal) {
      if (oldVal === newVal || !this.isConnected) return;
      this._applyAttributes();
      this._resolveColors();
      this._renderDataTemplate();
      this._renderHud();
      if (this._frozen && this._sim) {
        ENGINE.renderCard(this);
      }
    }

    _readPayloadAndParams() {
      // 1. Embedded JSON script payload (used by standalone viewer_template.html)
      const jsonScript = this.querySelector('script[type="application/json"]');
      if (jsonScript) {
        try {
          const payload = JSON.parse(jsonScript.textContent || "{}");
          if (payload.config) Object.assign(this._cfg, payload.config);
          if (Array.isArray(payload.cards) && payload.cards.length) {
            this._cardsData = payload.cards;
          } else if (payload.card) {
            this._cardsData = [payload.card];
          }
          if (typeof payload.seed === "number") this._seed = payload.seed;
        } catch (e) {
          console.warn("[fluid-glass] Invalid JSON payload:", e);
        }
      }

      // 2. HTML attributes
      this._applyAttributes();

      // 3. External JSON `src` if provided
      const src = this.getAttribute("src");
      if (src) {
        fetch(src)
          .then((r) => r.json())
          .then((payload) => {
            if (payload.config) Object.assign(this._cfg, payload.config);
            if (Array.isArray(payload.cards)) this._cardsData = payload.cards;
            else if (payload.card) this._cardsData = [payload.card];
            this._applyAttributes();
            this._resolveColors();
            this._renderDataTemplate();
            this._renderHud();
            ENGINE.renderCard(this);
          })
          .catch((err) => console.warn("[fluid-glass] Could not load src:", err));
      }

      // 4. URL query overrides when in standalone `page` or `kit-card` mode
      if (this.hasAttribute("page") || this.hasAttribute("kit-card")) {
        const q = new URLSearchParams(window.location.search);
        if (q.has("fluid")) this._cfg.fluid = q.get("fluid").toLowerCase();
        if (q.has("palette")) this._cfg.palette = q.get("palette").toLowerCase();
        if (q.has("numerals")) this._cfg.numerals = q.get("numerals").toLowerCase();
        if (q.has("frost")) this._cfg.frost = clamp(parseFloat(q.get("frost")), 0.15, 0.88);
        if (q.has("blur")) this._cfg.blur = clamp(parseFloat(q.get("blur")), 0.0, 2.0);
        if (q.has("speed")) this._cfg.speed = clamp(parseFloat(q.get("speed")), 0.0, 3.0);
        if (q.has("iridescence")) this._cfg.iridescence = clamp(parseFloat(q.get("iridescence")), 0.0, 2.0);
        if (q.has("radius")) this._cfg.radius = clamp(parseFloat(q.get("radius")), 0, 64);
        if (q.has("ui")) this._cfg.ui = q.get("ui") !== "false" && q.get("ui") !== "0";
        if (q.has("card") && this.hasAttribute("page")) {
          this._activeCardIdx = clamp(parseInt(q.get("card"), 10) || 0, 0, Math.max(0, this._cardsData.length - 1));
        }
        if (q.has("freeze")) {
          this._freezeSpec = {
            time: Math.max(0.1, parseFloat(q.get("freeze")) || 2.4),
            mouse: q.get("mouse") || "",
            stir: q.get("stir") || "",
          };
        }
      }
    }

    _applyAttributes() {
      const str = (k) => this.getAttribute(k);
      const num = (k, lo, hi) => {
        const v = parseFloat(this.getAttribute(k));
        return Number.isFinite(v) ? clamp(v, lo, hi) : undefined;
      };

      if (str("fluid")) this._cfg.fluid = str("fluid").toLowerCase();
      if (!FLUID_MODES.includes(this._cfg.fluid)) this._cfg.fluid = "silk";
      if (str("palette")) this._cfg.palette = str("palette").toLowerCase();
      if (str("numerals")) this._cfg.numerals = str("numerals").toLowerCase();

      const frost = num("frost", 0.15, 0.88);
      if (frost !== undefined) this._cfg.frost = frost;
      const blur = num("blur", 0.0, 2.5);
      if (blur !== undefined) this._cfg.blur = blur;
      const speed = num("speed", 0.0, 3.0);
      if (speed !== undefined) this._cfg.speed = speed;
      const react = num("reactivity", 0.0, 3.0);
      if (react !== undefined) this._cfg.reactivity = react;
      const irid = num("iridescence", 0.0, 2.5);
      if (irid !== undefined) this._cfg.iridescence = irid;
      const rad = num("radius", 0, 72);
      if (rad !== undefined) this._cfg.radius = rad;
      const bevel = num("bevel", 0.0, 2.0);
      if (bevel !== undefined) this._cfg.bevel = bevel;
      const tilt = num("tilt", 0.0, 2.5);
      if (tilt !== undefined) this._cfg.tilt = tilt;
      if (this.hasAttribute("ui")) {
        const u = str("ui");
        this._cfg.ui = u !== "false" && u !== "0";
      }
    }

    _currentCardData() {
      const fromDeck = this._cardsData[this._activeCardIdx] || {};
      const attrOrbital = this.getAttribute("orbital");
      return {
        label: this.getAttribute("label") ?? fromDeck.label ?? "",
        badge: this.getAttribute("badge") ?? fromDeck.badge ?? "",
        action: this.hasAttribute("action") ? this.getAttribute("action") !== "false" : !!fromDeck.action,
        value: this.getAttribute("value") ?? fromDeck.value ?? "",
        sublabel: this.getAttribute("sublabel") ?? fromDeck.sublabel ?? "",
        rightValue: this.getAttribute("right-value") ?? fromDeck.rightValue ?? "",
        rightSublabel: this.getAttribute("right-sublabel") ?? fromDeck.rightSublabel ?? "",
        orbital: attrOrbital !== null ? attrOrbital !== "false" && attrOrbital !== "0" : !!fromDeck.orbital,
        bottomLabel: this.getAttribute("bottom-label") ?? fromDeck.bottomLabel ?? "",
        bottomValue: this.getAttribute("bottom-value") ?? fromDeck.bottomValue ?? "",
        bottomRightLabel: this.getAttribute("bottom-right-label") ?? fromDeck.bottomRightLabel ?? "",
        bottomRightValue: this.getAttribute("bottom-right-value") ?? fromDeck.bottomRightValue ?? "",
        numerals: this.getAttribute("numerals") ?? fromDeck.numerals ?? null,
        meter: fromDeck.meter ?? (this.hasAttribute("meter") ? parseFloat(this.getAttribute("meter")) : null),
        meterLabel: fromDeck.meterLabel ?? this.getAttribute("meter-label") ?? "",
        delta: this.getAttribute("delta") ?? fromDeck.delta ?? "",
        caption: this.getAttribute("caption") ?? fromDeck.caption ?? "",
        sparkline: fromDeck.sparkline || null,
        rows: fromDeck.rows || null,
        fluid: fromDeck.fluid || null,
        palette: fromDeck.palette || null,
      };
    }

    _resolveColors() {
      const cardData = this._currentCardData();
      const qPal = (this.hasAttribute("page") || this.hasAttribute("kit-card"))
        ? new URLSearchParams(window.location.search).get("palette")
        : null;
      const palName = (qPal || this.getAttribute("palette") || cardData.palette || this._cfg.palette || "fintech").toLowerCase();
      const p = PALETTES[palName] || PALETTES.fintech;
      this._activePalette = p;

      const glassHex = this.getAttribute("glass-color") || this._cfg.glassColor || p.glass;
      const primaryHex = this.getAttribute("primary-color") || this._cfg.primaryColor || p.primary;
      const secondaryHex = this.getAttribute("secondary-color") || this._cfg.secondaryColor || p.secondary;
      const accentHex = this.getAttribute("accent-color") || this._cfg.accentColor || p.accent;
      const pageBg = this._cfg.background || p.pageBg;
      const pageGlow = this._cfg.background ? this._cfg.background : p.pageGlow || pageBg;

      this._resolvedColors = {
        glass: hexToRgb(glassHex, [0.03, 0.10, 0.11]),
        glassTop: hexToRgb(p.glassTop, [0.04, 0.13, 0.14]),
        deep: hexToRgb(p.deep, [0.02, 0.17, 0.19]),
        primary: hexToRgb(primaryHex, [0.07, 0.79, 0.70]),
        secondary: hexToRgb(secondaryHex, [0.49, 1.0, 0.92]),
        accent: hexToRgb(accentHex, [0.89, 0.81, 1.0]),
        violet: hexToRgb(p.violet, [0.55, 0.48, 1.0]),
        dark: !!p.dark,
        fintechRim: !!p.fintechRim,
      };

      if (p.dark) this.setAttribute("dark-ui", "");
      else this.removeAttribute("dark-ui");

      const st = this.style;
      st.setProperty("--fg-page-bg", pageBg);
      st.setProperty("--fg-page-glow", pageGlow);
      st.setProperty("--fg-radius", `${this._cfg.radius}px`);
      st.setProperty("--fg-text", p.text);
      st.setProperty("--fg-subtext", p.subtext);
      st.setProperty("--fg-muted", p.muted);
      st.setProperty("--fg-pill-bg", p.pillBg);
      st.setProperty("--fg-pill-border", p.pillBorder);
      st.setProperty("--fg-pill-ring", p.pillRing);
      if (p.dark) {
        st.setProperty("--fg-shadow", "0 34px 76px -18px rgba(0, 0, 0, 0.72), 0 8px 24px rgba(0, 0, 0, 0.45)");
      } else {
        st.setProperty("--fg-shadow", "0 26px 58px -20px rgba(22, 20, 38, 0.11), 0 4px 14px -4px rgba(22, 20, 38, 0.045)");
      }
      if (this.hasAttribute("page") && document.body) {
        document.documentElement.style.setProperty("--page-bg", pageBg);
      }
    }

    _syncSlotVisibility() {
      const assigned = this._slotEl.assignedNodes({ flatten: true }).filter((n) => {
        if (n.nodeType === Node.ELEMENT_NODE && n.tagName === "SCRIPT") return false;
        if (n.nodeType === Node.TEXT_NODE && !n.textContent.trim()) return false;
        return true;
      });
      this._dataEl.style.display = assigned.length > 0 ? "none" : "flex";
    }

    _renderValueToken(val, heightPx, useDot) {
      if (!val) return "";
      if (useDot) return renderDotMatrixSvg(val, heightPx);
      return `<span class="fg-value" style="font-size:${Math.round(heightPx * 1.45)}px">${escHtml(val)}</span>`;
    }

    _renderDataTemplate() {
      this._syncSlotVisibility();
      const d = this._currentCardData();
      if (d.fluid && !this.hasAttribute("fluid") && !new URLSearchParams(window.location.search).has("fluid")) {
        this._cfg.fluid = d.fluid;
      }

      if (!d.label && !d.value && !d.caption && !d.rows && !d.bottomValue) {
        this._dataEl.innerHTML = "";
        return;
      }

      const numPref = (d.numerals || this._cfg.numerals || "auto").toLowerCase();
      const useDot =
        numPref === "dot" ||
        (numPref === "auto" && this._activePalette && this._activePalette.defaultNumerals === "dot");

      const rightHeader = d.action
        ? `<span class="fg-action-btn" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4.5 11.5L11.5 4.5M6 4.5h5.5V10"/>
            </svg>
          </span>`
        : d.badge
        ? `<span class="fg-pill">${escHtml(d.badge)}</span>`
        : "";

      const topRow =
        d.label || rightHeader
          ? `<div class="fg-top-row">
              <span class="fg-label">${escHtml(d.label)}</span>
              ${rightHeader}
            </div>`
          : "";

      const isSplitFintech = !!(d.rightValue || d.sublabel || d.orbital || d.bottomValue);

      const uiAccent = (this._activePalette && this._activePalette.uiAccent) || "#64fce7";

      if (isSplitFintech) {
        const topValH = String(d.value || "").length >= 8 ? 26 : 29;
        const upperSplit =
          d.value || d.rightValue
            ? `<div class="fg-split-row">
                <div>
                  ${this._renderValueToken(d.value, topValH, useDot)}
                  ${d.sublabel ? `<div class="fg-sub">${escHtml(d.sublabel)}</div>` : ""}
                </div>
                ${
                  d.rightValue || d.rightSublabel
                    ? `<div class="fg-split-col-right">
                        ${this._renderValueToken(d.rightValue, topValH, useDot)}
                        ${d.rightSublabel ? `<div class="fg-sub">${escHtml(d.rightSublabel)}</div>` : ""}
                      </div>`
                    : ""
                }
              </div>`
            : "";

        const orbitalHtml = d.orbital
          ? `<div class="fg-orbital-wrap" aria-hidden="true">
              <svg class="fg-orbital-svg" viewBox="0 0 200 200" fill="none">
                <circle cx="100" cy="100" r="81" stroke="rgba(205,252,246,0.46)" stroke-width="1.2" stroke-dasharray="1.3 5.1" stroke-linecap="round"/>
                <circle cx="100" cy="126" r="53" stroke="rgba(165,250,239,0.70)" stroke-width="1.15"/>
                <g class="fg-orbital-node">
                  <circle cx="100" cy="50.5" r="7.0" stroke="rgba(195,252,246,0.58)" stroke-width="1.0"/>
                  <circle cx="100" cy="43.5" r="7.6" fill="${uiAccent}"/>
                </g>
                <g transform="translate(100, 91)">
                  <polygon points="0,-7.5 7.5,0 -7.5,0" fill="${uiAccent}"/>
                  <polygon points="-7.5,0 7.5,0 0,7.5" stroke="${uiAccent}" stroke-width="1.1" fill="none"/>
                </g>
              </svg>
            </div>`
          : "";

        let midChartHtml = "";
        if (Array.isArray(d.sparkline) && d.sparkline.length >= 2) {
          const vals = d.sparkline.map(Number).filter(Number.isFinite);
          const min = Math.min(...vals);
          const max = Math.max(...vals);
          const span = Math.max(max - min, 1e-5);
          const coords = vals.map((v, i) => [
            6 + (i / (vals.length - 1)) * 268,
            62 - ((v - min) / span) * 48,
          ]);
          // Smooth Catmull-Rom / quadratic midpoint SVG path
          let pathD = `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
          for (let i = 1; i < coords.length; i++) {
            const prev = coords[i - 1];
            const cur = coords[i];
            const mx = ((prev[0] + cur[0]) * 0.5).toFixed(1);
            pathD += ` C ${mx} ${prev[1].toFixed(1)}, ${mx} ${cur[1].toFixed(1)}, ${cur[0].toFixed(1)} ${cur[1].toFixed(1)}`;
          }
          const last = coords[coords.length - 1];
          const areaD = `${pathD} L ${last[0].toFixed(1)} 72 L ${coords[0][0].toFixed(1)} 72 Z`;
          const gradId = `fgGrad_${Math.random().toString(36).slice(2, 8)}`;
          const ticks = [0, 0.25, 0.5, 0.75, 1].map((u) => {
            const tx = (6 + u * 268).toFixed(1);
            return `<line x1="${tx}" y1="10" x2="${tx}" y2="72" stroke="rgba(255,255,255,0.07)" stroke-dasharray="1.5 4"/>`;
          }).join("");
          midChartHtml = `<svg class="fg-chart-svg" viewBox="0 0 280 76" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${uiAccent}" stop-opacity="0.34"/>
                <stop offset="100%" stop-color="${uiAccent}" stop-opacity="0.0"/>
              </linearGradient>
            </defs>
            ${ticks}
            <path d="${areaD}" fill="url(#${gradId})"/>
            <path d="${pathD}" fill="none" stroke="${uiAccent}" stroke-width="2.1" stroke-linecap="round"/>
            <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="8.5" stroke="${uiAccent}" stroke-opacity="0.38" stroke-width="1.1" fill="none"/>
            <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4.2" fill="${uiAccent}"/>
          </svg>`;
        }

        let midMeterHtml = "";
        if (typeof d.meter === "number" && Number.isFinite(d.meter)) {
          const ratio = clamp(d.meter, 0, 1);
          const cols = 26;
          const litCols = Math.round(ratio * cols);
          const dots = [];
          for (let c = 0; c < cols; c++) {
            const lit = c < litCols;
            const cx = (4 + c * 10.6).toFixed(1);
            for (let r = 0; r < 3; r++) {
              const cy = (5 + r * 8.5).toFixed(1);
              dots.push(
                `<circle cx="${cx}" cy="${cy}" r="2.2" fill="${lit ? uiAccent : "rgba(255,255,255,0.14)"}" opacity="${lit ? (0.72 + 0.28 * (c / cols)).toFixed(2) : "1"}"/>`
              );
            }
          }
          midMeterHtml = `<div class="fg-meter-wrap" aria-hidden="true">
            ${d.meterLabel ? `<div class="fg-meter-head"><span>${escHtml(d.meterLabel)}</span><span>${Math.round(ratio * 100)}%</span></div>` : ""}
            <svg class="fg-meter-svg" viewBox="0 0 278 28">${dots.join("")}</svg>
          </div>`;
        }

        let midRowsHtml = "";
        if (Array.isArray(d.rows) && d.rows.length) {
          midRowsHtml =
            `<div class="fg-rows" style="margin-top:2px">` +
            d.rows
              .map(
                (r) =>
                  `<div class="fg-row"><span class="fg-row-k">${escHtml(r.label ?? r[0])}</span><span class="fg-row-v">${escHtml(r.value ?? r[1])}</span></div>`
              )
              .join("") +
            `</div>`;
        }

        const midZone =
          midChartHtml || midMeterHtml || midRowsHtml
            ? `<div class="fg-mid-zone">${midChartHtml}${midMeterHtml}${midRowsHtml}</div>`
            : "";

        const bottomSplit =
          d.bottomLabel || d.bottomValue || d.bottomRightLabel || d.bottomRightValue
            ? `<div class="fg-bottom-split">
                <div>
                  ${d.bottomLabel ? `<div class="fg-bottom-label">${escHtml(d.bottomLabel)}</div>` : ""}
                  ${this._renderValueToken(d.bottomValue, 28, useDot)}
                </div>
                ${
                  d.bottomRightLabel || d.bottomRightValue
                    ? `<div class="fg-split-col-right">
                        ${d.bottomRightLabel ? `<div class="fg-bottom-label">${escHtml(d.bottomRightLabel)}</div>` : ""}
                        ${this._renderValueToken(d.bottomRightValue, 28, useDot)}
                      </div>`
                    : ""
                }
              </div>`
            : "";

        const capRow = d.caption ? `<p class="fg-caption" style="margin-top:10px">${formatCaption(d.caption)}</p>` : "";
        this._dataEl.innerHTML = `${topRow}${upperSplit}${orbitalHtml}${midZone}${capRow}${bottomSplit}`;
        return;
      }

      // Standard KPI / Bento metric card layout
      let sparkHtml = "";
      if (Array.isArray(d.sparkline) && d.sparkline.length >= 2) {
        const vals = d.sparkline.map(Number).filter(Number.isFinite);
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        const span = Math.max(max - min, 1e-5);
        const pts = vals
          .map((v, i) => {
            const x = (i / (vals.length - 1)) * 260;
            const y = 30 - ((v - min) / span) * 24;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ");
        sparkHtml = `<svg class="fg-spark" viewBox="0 0 260 34" preserveAspectRatio="none" aria-hidden="true">
          <polyline fill="none" stroke="currentColor" stroke-opacity="0.68" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
        </svg>`;
      }

      let rowsHtml = "";
      if (Array.isArray(d.rows) && d.rows.length) {
        rowsHtml =
          `<div class="fg-rows">` +
          d.rows
            .map(
              (r) =>
                `<div class="fg-row"><span class="fg-row-k">${escHtml(r.label ?? r[0])}</span><span class="fg-row-v">${escHtml(r.value ?? r[1])}</span></div>`
            )
            .join("") +
          `</div>`;
      }

      const valRow = d.value
        ? `<div class="fg-value-row">
            ${useDot ? renderDotMatrixSvg(d.value, 44) : `<span class="fg-value">${escHtml(d.value)}</span>`}
            ${d.delta ? `<span class="fg-delta">${escHtml(d.delta)}</span>` : ""}
          </div>`
        : "";

      const capRow = d.caption ? `<p class="fg-caption">${formatCaption(d.caption)}</p>` : "";

      this._dataEl.innerHTML = `${topRow}${valRow}${capRow}${sparkHtml}${rowsHtml}`;
    }

    _renderHud() {
      if (!this.hasAttribute("page") || !this._cfg.ui) {
        this._hudEl.classList.remove("visible");
        this._hudEl.innerHTML = "";
        return;
      }

      this._hudEl.classList.add("visible");
      const modeBtns = FLUID_MODES.map((m) => {
        const cls = m === this._cfg.fluid ? "fg-btn active" : "fg-btn";
        return `<button class="${cls}" type="button" data-fluid="${m}">${FLUID_LABELS[m]}</button>`;
      }).join("");

      let cardBtns = "";
      if (this._cardsData.length > 1) {
        cardBtns =
          `<span class="fg-sep"></span>` +
          this._cardsData
            .map((c, idx) => {
              const cls = idx === this._activeCardIdx ? "fg-btn active" : "fg-btn";
              const title = escHtml(c.shortLabel || c.label || `Card ${idx + 1}`);
              return `<button class="${cls}" type="button" data-card="${idx}">${title}</button>`;
            })
            .join("");
      }

      this._hudEl.innerHTML = modeBtns + cardBtns;
      this._hudEl.querySelectorAll("button[data-fluid]").forEach((btn) => {
        btn.addEventListener("click", () => this.setFluid(btn.dataset.fluid));
      });
      this._hudEl.querySelectorAll("button[data-card]").forEach((btn) => {
        btn.addEventListener("click", () => this.setCard(parseInt(btn.dataset.card, 10)));
      });
    }

    _setupObservers() {
      this._ro = new ResizeObserver(() => this._measure());
      this._ro.observe(this._shellEl);

      this._io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            this._visible = e.isIntersecting;
          }
          if (this._visible) ENGINE.start();
        },
        { threshold: 0.01 }
      );
      this._io.observe(this);
    }

    _measure() {
      const rect = this._shellEl.getBoundingClientRect();
      const w = Math.max(64, Math.round(rect.width || 356));
      const h = Math.max(64, Math.round(rect.height || 458));
      const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
      this._width = w;
      this._height = h;
      this._dpr = dpr;
      this._pixelW = Math.round(w * dpr);
      this._pixelH = Math.round(h * dpr);

      if (this._canvasEl.width !== this._pixelW || this._canvasEl.height !== this._pixelH) {
        this._canvasEl.width = this._pixelW;
        this._canvasEl.height = this._pixelH;
        if (this._sim) ENGINE.renderCard(this);
      }
    }

    _bindInteractions() {
      const toLocalUv = (clientX, clientY) => {
        const r = this._shellEl.getBoundingClientRect();
        const ux = clamp((clientX - r.left) / Math.max(r.width, 1), 0, 1);
        const uy = clamp(1.0 - (clientY - r.top) / Math.max(r.height, 1), 0, 1); // y=0 at bottom
        return [ux, uy];
      };

      this._shellEl.addEventListener("pointerenter", (e) => {
        const [ux, uy] = toLocalUv(e.clientX, e.clientY);
        this._ptr.x = this._ptr.tx = ux;
        this._ptr.y = this._ptr.ty = uy;
        this._ptr.targetActive = 1;
      });

      this._shellEl.addEventListener("pointermove", (e) => {
        const [ux, uy] = toLocalUv(e.clientX, e.clientY);
        this._ptr.tx = ux;
        this._ptr.ty = uy;
        this._ptr.targetActive = 1;
        this._tilt.tx = (ux - 0.5) * 2.0;
        this._tilt.ty = (uy - 0.5) * 2.0;
      });

      this._shellEl.addEventListener("pointerdown", (e) => {
        const [ux, uy] = toLocalUv(e.clientX, e.clientY);
        this._ptr.tx = ux;
        this._ptr.ty = uy;
        this._ptr.targetActive = 1;
        this._ptr.pulse = 1.0;
      });

      this._shellEl.addEventListener("pointerleave", () => {
        this._ptr.targetActive = 0;
        this._tilt.tx = 0;
        this._tilt.ty = 0;
      });

      window.addEventListener("keydown", (e) => {
        if (!this.hasAttribute("page")) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const idx = FLUID_MODES.indexOf(this._cfg.fluid);
          const next = (idx + (e.key === "ArrowRight" ? 1 : FLUID_MODES.length - 1)) % FLUID_MODES.length;
          this.setFluid(FLUID_MODES[next]);
        }
      });
    }

    _advanceInteractive(dt) {
      this._simTime += dt;
      const ease = Math.min(1, dt * 15);
      const nx = this._ptr.x + (this._ptr.tx - this._ptr.x) * ease;
      const ny = this._ptr.y + (this._ptr.ty - this._ptr.y) * ease;
      this._ptr.dx = (nx - this._ptr.x) / Math.max(dt, 1 / 120);
      this._ptr.dy = (ny - this._ptr.y) / Math.max(dt, 1 / 120);
      this._ptr.x = nx;
      this._ptr.y = ny;
      this._ptr.active += (this._ptr.targetActive - this._ptr.active) * Math.min(1, dt * 8);

      // Update featherweight analytical vortex wake for mode 4 ("caustic")
      const spd = Math.hypot(this._ptr.dx, this._ptr.dy);
      if (this._ptr.active > 0.2 && spd > 0.08) {
        const v = this._vortToggle === 0 ? this._vortA : this._vortB;
        v[0] = nx;
        v[1] = ny;
        v[2] = clamp(this._ptr.dx * 0.45, -1.2, 1.2);
        v[3] = clamp(this._ptr.dy * 0.45, -1.2, 1.2);
        this._vortToggle ^= 1;
      }
      this._vortA[2] *= 0.95;
      this._vortA[3] *= 0.95;
      this._vortB[2] *= 0.95;
      this._vortB[3] *= 0.95;

      // Smooth 3D card perspective hover tilt
      this._tilt.x += (this._tilt.tx - this._tilt.x) * Math.min(1, dt * 7);
      this._tilt.y += (this._tilt.ty - this._tilt.y) * Math.min(1, dt * 7);
      if (this._cfg.tilt > 0.001) {
        const rx = (-this._tilt.y * 3.4 * this._cfg.tilt).toFixed(2);
        const ry = (this._tilt.x * 3.8 * this._cfg.tilt).toFixed(2);
        this._shellEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      } else {
        this._shellEl.style.transform = "";
      }

      const orbNode = this._dataEl.querySelector(".fg-orbital-node");
      if (orbNode) {
        const deg = (Math.sin(this._simTime * 0.9) * 5.5 + this._tilt.x * 14.0).toFixed(2);
        orbNode.setAttribute("transform", `rotate(${deg} 100 100)`);
      }
    }

    _runDeterministicFreeze(spec) {
      this._frozen = true;
      this._seed = 1.25;
      const steps = clamp(Math.round(spec.time * 60), 20, 360);
      const dt = 1 / 60;

      // Optional simulated cursor stir path `x0,y0->x1,y1` or hover point `x,y` (in screen-top coords 0..1)
      let p0 = null;
      let p1 = null;
      if (spec.stir && spec.stir.includes("->")) {
        const [a, b] = spec.stir.split("->");
        const [ax, ay] = a.split(",").map(Number);
        const [bx, by] = b.split(",").map(Number);
        p0 = [ax, 1 - ay];
        p1 = [bx, 1 - by];
      } else if (spec.mouse && spec.mouse.includes(",")) {
        const [mx, my] = spec.mouse.split(",").map(Number);
        p0 = [mx - 0.14, 1 - (my + 0.05)];
        p1 = [mx, 1 - my];
      }

      for (let i = 0; i < steps; i++) {
        this._simTime += dt;
        if (p0 && p1 && i >= steps - 34) {
          const u = (i - (steps - 34)) / 33;
          const s = u * u * (3 - 2 * u);
          const nx = p0[0] + (p1[0] - p0[0]) * s;
          const ny = p0[1] + (p1[1] - p0[1]) * s;
          this._ptr.dx = (nx - this._ptr.x) / dt;
          this._ptr.dy = (ny - this._ptr.y) / dt;
          this._ptr.x = this._ptr.tx = nx;
          this._ptr.y = this._ptr.ty = ny;
          this._ptr.active = 1;
          this._ptr.pulse = i === steps - 28 ? 1.0 : 0.0;
          this._vortA = [nx, ny, clamp(this._ptr.dx * 0.45, -1, 1), clamp(this._ptr.dy * 0.45, -1, 1)];
        }
        ENGINE.stepPhysics(this, dt, 10);
      }
      ENGINE.renderCard(this);
    }

    /* Public JS API */
    setFluid(mode) {
      const m = String(mode || "").toLowerCase();
      if (!FLUID_MODES.includes(m)) return;
      this._cfg.fluid = m;
      this._renderHud();
      if (this._sim) ENGINE.renderCard(this);
      this.dispatchEvent(new CustomEvent("fluidchange", { detail: { fluid: m } }));
    }

    setCard(index) {
      if (!this._cardsData.length) return;
      this._activeCardIdx = clamp(index, 0, this._cardsData.length - 1);
      this._resolveColors();
      this._renderDataTemplate();
      this._renderHud();
      if (this._sim) ENGINE.renderCard(this);
      this.dispatchEvent(new CustomEvent("cardchange", { detail: { index: this._activeCardIdx, card: this._currentCardData() } }));
    }

    setData(cardOrDeck) {
      if (Array.isArray(cardOrDeck)) this._cardsData = cardOrDeck;
      else if (cardOrDeck && typeof cardOrDeck === "object") this._cardsData = [cardOrDeck];
      this._activeCardIdx = 0;
      this._resolveColors();
      this._renderDataTemplate();
      this._renderHud();
      if (this._sim) ENGINE.renderCard(this);
    }

    impulse(ux = 0.5, uy = 0.72, vx = 0.35, vy = 0.25) {
      this._ptr.x = this._ptr.tx = clamp(ux, 0, 1);
      this._ptr.y = this._ptr.ty = clamp(1 - uy, 0, 1);
      this._ptr.dx = vx * 8;
      this._ptr.dy = -vy * 8;
      this._ptr.active = 1;
      this._ptr.pulse = 1;
    }

    step(dt = 1 / 60, count = 1) {
      if (!this._sim) return;
      for (let i = 0; i < count; i++) {
        this._advanceInteractive(dt);
        ENGINE.stepPhysics(this, dt, 10);
      }
      ENGINE.renderCard(this);
    }
  }

  customElements.define("fluid-glass", FluidGlassElement);
})();
