/*! forge-reveal: scroll-driven & interactive 3D wireframe/CAD-trace reveal, as a <forge-reveal> element. MIT licence.
    <script src="forge-reveal.js"></script>
    <forge-reveal src="forklift.fr" drive="scroll" style="position: sticky; top: 0; height: 100vh"></forge-reveal>
   Any setting can be an attribute (drive="scroll" direction="front-back" palette="ember" bloom="1.0" ui="false").
   Methods: el.seek(0..1), el.play(), el.pause(), el.show("Label" or index), el.next(), el.prev().
   Properties: el.progress, el.labels, el.current.
   Events: "ready", "progress" (detail: { progress }), "change" (detail: { label, index }). */
(function () {
"use strict";
if (typeof customElements === "undefined" || customElements.get("forge-reveal")) return;

const CSS = `
  :host { display: block; position: relative; width: 100%; height: 560px; overflow: hidden;
          background: var(--bg, #05070a); user-select: none; -webkit-user-select: none; }
  :host([hidden]) { display: none; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: pan-y; }
  canvas.dragging { cursor: grabbing; }
  #hud { position: absolute; left: 50%; bottom: 3.8%; transform: translateX(-50%);
         display: flex; flex-direction: column; align-items: center; gap: 10px;
         max-width: 86%; z-index: 2; pointer-events: none;
         font: 11px/1 ui-monospace, "Cascadia Mono", Consolas, monospace; letter-spacing: .10em; text-transform: uppercase;
         color: var(--fg, #dce6f2); }
  #bar { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; pointer-events: auto; }
  #bar:empty { display: none; }
  #bar button { all: unset; cursor: pointer; padding: 7px 12px; border: 1px solid rgba(220,230,242,.28);
                background: rgba(8,11,16,.68); backdrop-filter: blur(8px); color: var(--fg, #dce6f2); opacity: .68; transition: opacity .15s, border-color .15s; }
  #bar button:hover { opacity: .95; border-color: rgba(220,230,242,.6); }
  #bar button[aria-pressed="true"] { opacity: 1; background: var(--fg, #dce6f2); color: #080b10; border-color: var(--fg, #dce6f2); }
  #scrub { display: flex; align-items: center; gap: 12px; padding: 8px 14px; border-radius: 999px;
           background: rgba(8,11,16,.62); border: 1px solid rgba(220,230,242,.16); backdrop-filter: blur(8px);
           pointer-events: auto; }
  #trackline { position: relative; width: 168px; height: 16px; display: flex; align-items: center; cursor: pointer; }
  #trackbg { width: 100%; height: 2px; background: rgba(220,230,242,.20); border-radius: 2px; overflow: hidden; }
  #trackfill { height: 100%; width: 0%; background: var(--ember, #ff6a14); box-shadow: 0 0 8px var(--ember, #ff6a14); }
  #pct { min-width: 3.4em; text-align: right; font-variant-numeric: tabular-nums; opacity: .82; }
  #hint { opacity: .52; font-size: 10px; letter-spacing: .14em; text-align: center; transition: opacity .35s; }
  #err { position: absolute; inset: 0; display: none; place-items: center; font: 14px ui-monospace, monospace; color: #dce6f2; }
`;

const HTML = `<canvas id="c"></canvas>
<div id="hud">
  <div id="bar"></div>
  <div id="scrub" title="Click or drag to scrub reveal">
    <span id="mode-lbl">Scroll</span>
    <div id="trackline"><div id="trackbg"><div id="trackfill"></div></div></div>
    <span id="pct">0%</span>
  </div>
  <div id="hint">Scroll to forge &middot; Hover to probe &middot; Drag to turn</div>
</div>
<div id="err">This needs a browser with WebGL2.</div>`;

function mount(host, shadow, PAYLOAD, opts) {
  const DEFAULTS = {
    background: "#040507",        // "#hex" or "transparent"
    floor: "#364049",             // studio floor spotlight tint
    clay: "#eef2f6",              // solidified model colour
    ember: "#ff5508",             // molten frontier & spark colour
    trace: "#dde6f0",             // cooled architectural CAD trace colour
    material: "clay",             // "clay" (clean studio monochrome) or "original" (blend mesh colours)
    drive: "scroll",              // "scroll" (driven by page scroll), "auto" (plays automatically), "scrub" (manual/API)
    direction: "front-back",      // "front-back", "back-front", "left-right", "right-left", "bottom-top", or degrees
    scrollPages: 3.4,             // scroll runway height in viewport multiples on the standalone page
    duration: 4.6,                // reveal seconds when drive="auto"
    loop: true,                   // whether drive="auto" loops after holding on the finished model
    smooth: 0.14,                 // spring smoothing time constant (seconds) for silky scroll response
    band: 0.27,                   // width of the molten wireframe & spark frontier (share of model span)
    bloom: 0.95,                  // intensity of HDR optical glow
    sparks: 1.0,                  // spark density / brightness multiplier (0 = off)
    traces: 1.0,                  // orthogonal CAD hairline intensity (0 = off)
    floorReflect: 0.72,           // studio floor gloss reflection strength (0 = no floor / floating)
    hoverProbe: 1.0,              // cursor section-plane cutaway strength (0 = off)
    parallax: 0.06,               // subtle cursor camera parallax (radians)
    yaw: 1.16,                    // camera horizontal angle (radians; 1.16 = front-left 3/4 hero angle)
    tilt: 0.175,                  // camera elevation angle (radians)
    spin: 0.0,                    // turntable idle spin (radians/sec)
    scale: 0.80,                  // framing zoom multiplier
    exposure: 1.0,                // filmic tonemap exposure
    ui: true,                     // show bottom scrub pill & model buttons
    start: 0,                     // initial model index
    progress: null                // fixed starting progress (0..1) when drive="scrub" or testing
  };

  const cfg = Object.assign({}, DEFAULTS, PAYLOAD.config || {});
  const qs = opts.query || new URLSearchParams("");
  const KEYS = {};
  for (const k in DEFAULTS) KEYS[k.toLowerCase()] = k;
  for (const [k0, v] of [...(opts.attrs || []), ...qs]) {
    const k = KEYS[String(k0).toLowerCase().replace(/-/g, "")];
    if (!k) continue;
    const d = DEFAULTS[k];
    if (v === "true" || v === "false") cfg[k] = v === "true";
    else if (typeof d === "number") cfg[k] = isNaN(+v) ? d : +v;
    else cfg[k] = isNaN(+v) || k === "direction" || k === "drive" || k === "material" ? String(v) : +v;
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) { cfg.spin = 0; cfg.parallax = 0; cfg.smooth = 0.04; }

  const TEST = {
    freeze: qs.has("freeze") ? +qs.get("freeze") : null,
    progress: qs.has("progress") ? +qs.get("progress") : (cfg.progress !== null && !isNaN(+cfg.progress) ? +cfg.progress : null),
    mouse: qs.has("mouse") ? qs.get("mouse").split(",").map(Number) : null,
    section: qs.has("section") ? +qs.get("section") : null,
  };

  const hex = h => {
    h = String(h || "#000000").replace("#", "").trim();
    if (h.length === 3) h = [...h].map(c => c + c).join("");
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  };
  const srgbToLin = c => c.map(v => Math.pow(Math.max(0, v), 2.2));

  const transparent = cfg.background === "transparent";
  const bgSrgb = transparent ? [0.02, 0.03, 0.04] : hex(cfg.background);
  const bgLin = srgbToLin(bgSrgb);
  const floorLin = srgbToLin(hex(cfg.floor));
  const clayLin = srgbToLin(hex(cfg.clay));
  const emberLin = srgbToLin(hex(cfg.ember));
  const traceLin = srgbToLin(hex(cfg.trace));
  const lightTheme = !transparent && (0.2126 * bgSrgb[0] + 0.7152 * bgSrgb[1] + 0.0722 * bgSrgb[2]) > 0.55;

  host.style.setProperty("--bg", transparent ? "transparent" : cfg.background);
  host.style.setProperty("--fg", lightTheme ? "#1d232b" : cfg.trace);
  host.style.setProperty("--ember", cfg.ember);

  if (opts.page) {
    document.documentElement.style.setProperty("--page-bg", transparent ? "#05070a" : cfg.background);
    const trackEl = document.getElementById("track");
    if (trackEl) {
      const tall = cfg.drive === "scroll" && TEST.progress === null;
      trackEl.style.setProperty("--scroll-height", tall ? `${Math.max(1.8, cfg.scrollPages) * 100}vh` : "100vh");
    }
  }

  const canvas = shadow.getElementById("c");
  const gl = canvas.getContext("webgl2", {
    antialias: false, alpha: true, depth: true, premultipliedAlpha: true, powerPreference: "high-performance"
  });
  if (!gl) { shadow.getElementById("err").style.display = "grid"; return null; }

  const extFloat = gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("OES_texture_float_linear");
  const useFloatFbo = !!extFloat;
  const hdrScale = useFloatFbo ? 1.0 : 0.125;   // pack HDR 0..8 into 0..1 if float FBO unavailable

  // ---------------------------------------------------------------- shader helpers
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s), src);
      throw new Error(gl.getShaderInfoLog(s));
    }
    return s;
  }
  function program(vs, fs, uniforms) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (const name of uniforms) u[name] = gl.getUniformLocation(p, name);
    return { p, u };
  }

  const COMMON_GLSL = `
  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }
  float cellNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1,0,0));
    float n010 = hash31(i + vec3(0,1,0));
    float n110 = hash31(i + vec3(1,1,0));
    float n001 = hash31(i + vec3(0,0,1));
    float n101 = hash31(i + vec3(1,0,1));
    float n011 = hash31(i + vec3(0,1,1));
    float n111 = hash31(i + vec3(1,1,1));
    vec4 nz0 = vec4(n000, n100, n010, n110);
    vec4 nz1 = vec4(n001, n101, n011, n111);
    vec4 nz = mix(nz0, nz1, f.z);
    vec2 ny = mix(nz.xy, nz.zw, f.y);
    return mix(ny.x, ny.y, f.x);
  }
  // Incandescent blackbody-inspired ramp tinted by uEmber: deep crimson -> rich amber -> golden-white core
  vec3 emberSpectrum(float heat, vec3 emberCol) {
    vec3 deep = emberCol * vec3(1.12, 0.15, 0.015) * 1.05;
    vec3 mid  = mix(emberCol, vec3(1.0, 0.45, 0.04), 0.52) * 2.75;
    vec3 hot  = mix(emberCol, vec3(1.0, 0.86, 0.48), 0.76) * 6.80;
    vec3 c = mix(deep, mid, smoothstep(0.0, 0.58, heat));
    return mix(c, hot, smoothstep(0.56, 1.0, heat));
  }
  `;

  // 1. Studio Backdrop & Glossy Planar Reflection Floor
  const QUAD_VS = `#version 300 es
  precision highp float;
  out vec2 vUv;
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    vUv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.9999, 1.0);
  }`;

  const FLOOR_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform mat4 uInvVP;
  uniform vec3 uEye, uBg, uFloor, uEmber, uFrontWorld;
  uniform float uFloorReflect, uFrontActive, uHdrScale, uTransparent;
  uniform vec2 uModelSpanXZ;
  uniform float uSolidMaxZ, uSolidMinZ, uProgress;
  uniform sampler2D uReflSharp, uReflBlur;
  out vec4 fragColor;
  void main() {
    if (uTransparent > 0.5) { fragColor = vec4(0.0); return; }
    vec2 ndc = vUv * 2.0 - 1.0;
    vec4 pNear = uInvVP * vec4(ndc, -1.0, 1.0);
    vec4 pFar  = uInvVP * vec4(ndc,  1.0, 1.0);
    vec3 ro = pNear.xyz / pNear.w;
    vec3 rd = normalize(pFar.xyz / pFar.w - ro);

    // Seamless studio infinity backdrop (continuous across rd.y == 0, zero horizon seam)
    vec3 col = uBg;

    if (uFloorReflect > 0.001 && rd.y < -0.0015 && ro.y > 0.0) {
      float t = -ro.y / rd.y;
      vec3 hit = ro + rd * t;
      float r2 = dot(hit.xz, hit.xz);
      float pool = exp(-r2 * 0.16);
      float horizonFade = smoothstep(-0.002, -0.065, rd.y);

      // Sleek studio spotlight pool on dark satin slate floor
      vec3 baseFloor = mix(uBg, uFloor * 1.45, pool * horizonFade);

      // Soft contact ambient shadow directly beneath the already-solidified portion of the model
      vec2 boxD = abs(hit.xz) / max(uModelSpanXZ, vec2(0.15));
      float under = exp(-pow(max(boxD.x, 0.0), 2.2) * 2.1 - pow(max(boxD.y, 0.0), 2.2) * 2.1);
      float shadowMask = under * smoothstep(0.04, 0.35, uProgress);
      baseFloor *= 1.0 - 0.68 * shadowMask;

      // Sample true 3D planar reflection (sharp near floor contact, softly blurred deeper down)
      vec4 rs = texture(uReflSharp, vUv) / uHdrScale;
      vec4 rb = texture(uReflBlur, vUv) / uHdrScale;
      float blurMix = clamp(0.24 + (1.0 - vUv.y) * 1.45, 0.0, 1.0);
      vec3 reflCol = mix(rs.rgb, rb.rgb, blurMix);

      float fresnel = 0.22 + 0.65 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 4.0);
      float reflFade = exp(-r2 * 0.13) * horizonFade;
      col = baseFloor + reflCol * uFloorReflect * fresnel * reflFade;

      // Warm molten firelight pool directly beneath the active frontier
      float df = length(hit.xz - uFrontWorld.xz);
      float firePool = exp(-df * df * 3.2) * uFrontActive * horizonFade;
      col += uEmber * (0.34 * firePool * uFloorReflect);
    }
    fragColor = vec4(col * uHdrScale, 1.0);
  }`;

  // 2. Solidified Studio Clay / Material Mesh Pass
  const SOLID_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNrm;
  layout(location=2) in vec3 aCol;
  layout(location=3) in float aAo;
  layout(location=4) in float aLag;
  layout(location=5) in float aCurv;
  uniform mat4 uVP;
  uniform float uFlipY;
  out vec3 vModelPos;
  out vec3 vWorldPos;
  out vec3 vNrm;
  out vec3 vCol;
  out float vAo, vLag, vCurv;
  out vec2 vScreenNdc;
  void main() {
    vec3 p = aPos * 2.0;
    vModelPos = p;
    vWorldPos = vec3(p.x, p.y * uFlipY, p.z);
    vNrm = normalize(vec3(aNrm.x, aNrm.y * uFlipY, aNrm.z) + vec3(0.0, 1e-5, 0.0));
    vCol = aCol;
    vAo = aAo;
    vLag = aLag;
    vCurv = aCurv;
    vec4 clip = uVP * vec4(vWorldPos, 1.0);
    vScreenNdc = clip.xy / max(clip.w, 1e-5);
    gl_Position = clip;
  }`;

  const SOLID_FS = `#version 300 es
  precision highp float;
  in vec3 vModelPos, vWorldPos, vNrm, vCol;
  in float vAo, vLag, vCurv;
  in vec2 vScreenNdc;
  uniform vec3 uEye, uClay, uEmber, uSweepAxis;
  uniform float uSweepMin, uSweepSpan, uFront, uBand, uFrontActive;
  uniform float uMatMix, uHdrScale, uFlipY;
  uniform float uHoverPlane, uHoverStrength;
  out vec4 fragColor;
  ${COMMON_GLSL}
  void main() {
    if (vModelPos.y < -0.005) discard;

    // 1. Reveal frontier & hover section-plane cut:
    //    Everything before cutFront is the solid asset; everything after cutFront reveals orange wireframe.
    float sNorm = (dot(vModelPos, uSweepAxis) - uSweepMin) / max(uSweepSpan, 1e-4);
    float hoverSlicing = uHoverStrength * step(uHoverPlane, uFront);
    float scrollMicro = (cellNoise(vModelPos * 28.0) - 0.5) * 0.038 + (vLag - 0.5) * 0.055;
    float sectionMicro = (cellNoise(vModelPos * 44.0) - 0.5) * 0.005;
    float micro = mix(scrollMicro, sectionMicro, hoverSlicing);
    float cutFront = mix(uFront, min(uFront, uHoverPlane), uHoverStrength);
    float behind = cutFront - (sNorm + micro);
    if (behind < 0.0) discard;

    vec3 V = normalize(uEye - vWorldPos);
    vec3 N = normalize(vNrm);
    if (!gl_FrontFacing) N = -N;

    // 2. Sculptural studio overhead softbox clay lighting + deep cavity AO
    vec3 albedo = mix(uClay, pow(max(vCol, vec3(0.02)), vec3(2.2)), uMatMix);
    vec3 Lkey  = normalize(vec3(-0.32, 0.90, 0.28));
    vec3 Lfill = normalize(vec3(0.75, 0.28, 0.60));
    vec3 Lback = normalize(vec3(0.10, 0.62, -0.78));

    float key  = clamp(dot(N, Lkey) * 0.68 + 0.32, 0.0, 1.0);
    key = pow(key, 1.45);
    float fill = clamp(dot(N, Lfill) * 0.5 + 0.5, 0.0, 1.0);
    float back = pow(clamp(dot(N, Lback), 0.0, 1.0), 2.2);
    float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.4);

    vec3 H = normalize(Lkey + V);
    float spec = pow(clamp(dot(N, H), 0.0, 1.0), 42.0) * 0.20;

    float ao = mix(0.035, 1.0, pow(clamp(vAo, 0.0, 1.0), 1.52));
    float cavity = 1.0 - 0.18 * vCurv * (1.0 - key);
    vec3 studioLight = vec3(1.00, 1.01, 1.03) * (0.08 + 0.94 * key)
                     + vec3(0.46, 0.55, 0.66) * (0.15 * fill)
                     + vec3(0.76, 0.85, 0.95) * (0.18 * back + 0.22 * fres);
    studioLight = studioLight * cavity + vec3(0.05) * vCurv * key;
    vec3 col = albedo * studioLight * ao + vec3(spec * ao);

    // 3. Crisp molten orange cut-lip & warm firelight spilled onto solid clay at frontier / section plane
    float planeActive = max(uFrontActive, hoverSlicing);
    float lip = smoothstep(0.013, 0.0, behind) * planeActive;
    float subGlow = exp(-behind / max(uBand * 0.48, 0.035)) * planeActive;
    float facingWave = 0.30 + 0.70 * clamp(dot(N * vec3(1.0, uFlipY, 1.0), uSweepAxis), 0.0, 1.0);
    col += emberSpectrum(0.72, uEmber) * lip * 0.68;
    col += uEmber * (1.15 * subGlow * facingWave * (0.30 + 0.70 * ao));

    fragColor = vec4(col * uHdrScale, 1.0);
  }`;

  // 3. Molten Structural Wireframe Skeleton Pass
  const WIRE_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNrm;
  layout(location=2) in float aWeight;
  layout(location=3) in float aLag;
  layout(location=4) in float aRnd;
  uniform mat4 uVP;
  uniform vec3 uSweepAxis;
  uniform float uSweepMin, uSweepSpan, uFront, uBand, uFrontActive;
  uniform float uFlipY, uTime;
  uniform float uHoverPlane, uHoverStrength;
  out float vHeat, vAlpha, vPosY;
  void main() {
    vec3 p = aPos * 2.0;
    vPosY = p.y;
    vec3 wp = vec3(p.x, p.y * uFlipY, p.z);
    vec4 clip = uVP * vec4(wp, 1.0);

    float sNorm = (dot(p, uSweepAxis) - uSweepMin) / max(uSweepSpan, 1e-4);
    float sLocal = sNorm + (aLag - 0.5) * 0.065;
    float delta = (sLocal - uFront) / max(uBand, 0.04);

    // 1. Scroll frontier wave
    float waveIn  = smoothstep(1.05, 0.14, delta);
    float waveOut = smoothstep(-0.18, 0.03, delta);
    float frontierMask = waveIn * waveOut * uFrontActive;
    float waveHeat = clamp(1.0 - abs(delta - 0.10) * 1.45, 0.0, 1.0);

    // 2. Hover section plane: everything after uHoverPlane (up to uFront) reveals glowing orangish inside geometry
    float secDist = sNorm - uHoverPlane;
    float afterPlane = smoothstep(-0.010, 0.010, secDist)
                     * smoothstep(uFront + 0.04, uFront - 0.01, sNorm)
                     * uHoverStrength;
    float secNear = exp(-max(secDist, 0.0) * 6.0);
    float secMask = afterPlane * (0.68 + 0.32 * secNear);
    float secHeat = afterPlane * (0.36 + 0.64 * secNear);

    float shimmer = 0.80 + 0.20 * sin(uTime * 7.5 + aRnd * 42.0);
    float act = max(frontierMask, secMask);
    vAlpha = act * (0.32 + 0.68 * aWeight) * shimmer;
    vHeat = max(waveHeat * frontierMask, secHeat) * (0.44 + 0.56 * aWeight);

    clip.z -= 0.0006 * clip.w;
    gl_Position = clip;
  }`;

  const WIRE_FS = `#version 300 es
  precision highp float;
  in float vHeat, vAlpha, vPosY;
  uniform vec3 uEmber;
  uniform float uHdrScale;
  out vec4 fragColor;
  ${COMMON_GLSL}
  void main() {
    if (vAlpha < 0.010 || vPosY < -0.005) discard;
    vec3 c = emberSpectrum(clamp(vHeat, 0.0, 1.0), uEmber) * vAlpha * 0.34;
    fragColor = vec4(c * uHdrScale, vAlpha);
  }`;

  // 4. Clustered Surface Sintering Sparks & Rising Embers Pass
  const SPARK_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNrm;
  layout(location=2) in float aCluster;
  layout(location=3) in float aBright;
  layout(location=4) in float aSeed;
  uniform mat4 uVP;
  uniform vec3 uSweepAxis;
  uniform float uSweepMin, uSweepSpan, uFront, uBand, uFrontActive;
  uniform float uFlipY, uTime, uDpr, uSparks, uVelBoost;
  uniform float uHoverPlane, uHoverStrength;
  out float vHeat, vAlpha;
  void main() {
    if (uSparks <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 p = aPos * 2.0;
    float sNorm = (dot(p, uSweepAxis) - uSweepMin) / max(uSweepSpan, 1e-4);
    float clusterShift = (aCluster - 0.5) * 0.14;
    float delta = (sNorm + clusterShift - uFront) / max(uBand, 0.04);

    float pocket = smoothstep(0.28, 0.82, aCluster);
    float wave = smoothstep(1.18, 0.18, delta) * smoothstep(-0.15, 0.04, delta) * uFrontActive;
    wave *= mix(0.22, 1.45, pocket);

    // Section-plane spark shimmer across exposed post-plane geometry (brightest near section cut)
    float secDist = sNorm - uHoverPlane;
    float afterPlane = smoothstep(-0.008, 0.016, secDist)
                     * smoothstep(uFront + 0.04, uFront - 0.01, sNorm)
                     * uHoverStrength;
    float secNear = exp(-max(secDist, 0.0) * 5.5);
    float secSpark = afterPlane * (0.16 + 0.78 * secNear) * mix(0.35, 1.25, pocket);

    float life = fract(uTime * (0.45 + 0.55 * aSeed) + aSeed * 17.3);
    float flyer = step(0.84, aSeed) * max(wave, afterPlane * secNear);
    p.y += flyer * life * 0.26;
    p.x += flyer * sin(uTime * 3.1 + aSeed * 31.0) * 0.032 * life;
    p.z += flyer * cos(uTime * 2.7 + aSeed * 19.0) * 0.032 * life;
    p += aNrm * (0.008 * max(wave, secSpark) * sin(uTime * 9.0 + aSeed * 50.0));

    vec3 wp = vec3(p.x, p.y * uFlipY, p.z);
    vec4 clip = uVP * vec4(wp, 1.0);

    float twinkle = 0.55 + 0.45 * sin(uTime * (10.0 + 14.0 * aSeed) + aSeed * 83.0);
    float act = max(wave * (0.65 + 0.55 * uVelBoost), secSpark);
    vAlpha = clamp(act * (0.24 + 0.90 * aBright) * twinkle * uSparks, 0.0, 1.4);
    vHeat = clamp((0.30 + 0.70 * aBright) * (0.48 + 0.52 * pocket) * min(act * 1.25, 1.0), 0.0, 1.0);

    float sz = (1.25 + 3.1 * aBright * pocket + 1.8 * flyer * (1.0 - life)) * uDpr;
    gl_PointSize = clamp(sz, 1.0, 8.5 * uDpr);
    clip.z -= 0.001 * clip.w;
    gl_Position = (vAlpha < 0.02 || p.y < -0.002) ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
  }`;

  const SPARK_FS = `#version 300 es
  precision highp float;
  in float vHeat, vAlpha;
  uniform vec3 uEmber;
  uniform float uHdrScale;
  out vec4 fragColor;
  ${COMMON_GLSL}
  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(d, d);
    if (r2 > 1.0) discard;
    float falloff = exp(-r2 * 3.6);
    vec3 c = emberSpectrum(vHeat, uEmber) * falloff * vAlpha * 0.72;
    fragColor = vec4(c * uHdrScale, falloff * vAlpha);
  }`;

  // 5. Orthogonal 3D Manhattan CAD Trace Hairlines & Glowing Pinprick Ember Tips
  const TRACE_VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aAnc;
  layout(location=2) in float aArc;
  layout(location=3) in float aKind;     // 0..255 byte -> normalized 0..1
  layout(location=4) in float aSeed;
  layout(location=5) in float aTip;
  uniform mat4 uVP;
  uniform vec3 uSweepAxis;
  uniform float uSweepMin, uSweepSpan, uFront, uBand, uFrontActive;
  uniform float uFlipY, uTime, uDpr, uTraces, uPointPass;
  uniform float uHoverPlane, uHoverStrength;
  out float vWarmth, vAlpha, vIsPoint, vPosY;
  void main() {
    if (uTraces <= 0.001 || (uPointPass > 0.5 && aTip < 0.05)) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return;
    }
    vec3 p = aPos * 2.0;
    vec3 anc = aAnc * 2.0;
    int kind = int(floor(aKind * 255.0 + 0.5));

    if (kind == 3) {
      float drift = fract(uTime * (0.28 + 0.35 * aSeed) + aSeed * 11.0);
      p.y += drift * 0.22;
    }
    vPosY = p.y;

    vec3 wp = vec3(p.x, p.y * uFlipY, p.z);
    vec4 clip = uVP * vec4(wp, 1.0);

    float sAnc = (dot(anc, uSweepAxis) - uSweepMin) / max(uSweepSpan, 1e-4);
    float delta = (sAnc - uFront) / max(uBand, 0.04);

    // Frontier burst: shoots outward from anchor as wave approaches, fades behind
    float drawReach = smoothstep(1.30, 0.20, delta);
    float alongOk = smoothstep(drawReach + 0.16, drawReach - 0.06, aArc);
    float frontierBurst = alongOk * smoothstep(1.30, 0.30, delta) * smoothstep(-0.55, -0.04, delta) * uFrontActive;

    // Persistent architectural CAD hairlines (kind == 1) behind solid cut
    float cutFront = mix(uFront, min(uFront, uHoverPlane), uHoverStrength);
    float settled = 0.0;
    if (kind == 1) {
      float breathe = 0.58 + 0.42 * sin(uTime * 1.4 + aSeed * 29.0);
      settled = smoothstep(0.06, -0.22, (sAnc - cutFront) / max(uBand, 0.04)) * breathe * 0.36;
    }

    // Hover section plane lights up CAD traces in the exposed post-section region
    float secDist = sAnc - uHoverPlane;
    float secWake = smoothstep(-0.015, 0.02, secDist)
                  * smoothstep(uFront + 0.04, uFront - 0.01, sAnc)
                  * uHoverStrength * (0.38 + 0.52 * exp(-max(secDist, 0.0) * 4.5));

    float hotAct = max(frontierBurst, secWake);
    float totalAct = max(hotAct, settled) * uTraces;

    vWarmth = clamp(hotAct / max(totalAct, 1e-4), 0.0, 1.0);
    if (uPointPass > 0.5) {
      vWarmth = max(vWarmth, 0.80);
      vAlpha = totalAct * (0.60 + 0.72 * aTip);
      gl_PointSize = (2.0 + 1.6 * aTip) * uDpr;
      clip.z -= 0.0008 * clip.w;
      gl_Position = (vAlpha < 0.012 || p.y < 0.0) ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
    } else {
      vAlpha = totalAct * (kind == 3 ? 0.78 : 0.48);
      gl_PointSize = 1.0;
      clip.z -= 0.0008 * clip.w;
      gl_Position = clip;
    }
    vIsPoint = uPointPass;
  }`;

  const TRACE_FS = `#version 300 es
  precision highp float;
  in float vWarmth, vAlpha, vIsPoint, vPosY;
  uniform vec3 uEmber, uTrace;
  uniform float uHdrScale;
  out vec4 fragColor;
  ${COMMON_GLSL}
  void main() {
    if (vAlpha < 0.008 || vPosY < 0.0) discard;
    float shape = 1.0;
    if (vIsPoint > 0.5) {
      vec2 d = gl_PointCoord * 2.0 - 1.0;
      float r2 = dot(d, d);
      if (r2 > 1.0) discard;
      shape = exp(-r2 * 3.4);
    }
    vec3 cool = uTrace * 0.78;
    vec3 hot = emberSpectrum(0.68, uEmber) * (vIsPoint > 0.5 ? 0.92 : 0.48);
    vec3 c = mix(cool, hot, vWarmth) * shape * vAlpha;
    fragColor = vec4(c * uHdrScale, shape * vAlpha);
  }`;

  // 6. Bright-Pass / Blur Shaders for Optical HDR Bloom & Glossy Reflection Roughness
  const THRESH_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uTexel;
  uniform float uHdrScale;
  out vec4 fragColor;
  void main() {
    // 4-tap tent downsample + soft HDR knee so only glowing embers/wireframe bloom strongly
    vec3 c = (
      texture(uTex, vUv + uTexel * vec2(-0.5, -0.5)).rgb +
      texture(uTex, vUv + uTexel * vec2( 0.5, -0.5)).rgb +
      texture(uTex, vUv + uTexel * vec2(-0.5,  0.5)).rgb +
      texture(uTex, vUv + uTexel * vec2( 0.5,  0.5)).rgb
    ) * (0.25 / uHdrScale);
    float lum = max(c.r, max(c.g, c.b));
    // Strict HDR threshold > 1.05 so diffuse studio white clay never blooms; only emissive embers bloom
    float soft = clamp((lum - 1.04) / 0.85, 0.0, 1.0);
    float keep = max(lum - 1.18, 0.0) + soft * soft * 0.28;
    vec3 outCol = c * (keep / max(lum, 1e-4));
    fragColor = vec4(outCol * uHdrScale, 1.0);
  }`;

  const BLUR_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uStep;
  out vec4 fragColor;
  void main() {
    // 9-tap separable Gaussian via 5 hardware bilinear taps
    vec4 c = texture(uTex, vUv) * 0.227027;
    c += (texture(uTex, vUv + uStep * 1.384615) + texture(uTex, vUv - uStep * 1.384615)) * 0.316216;
    c += (texture(uTex, vUv + uStep * 3.230769) + texture(uTex, vUv - uStep * 3.230769)) * 0.070270;
    fragColor = c;
  }`;

  // 7. Final ACES Filmic Composite + Subtle Studio Vignette
  const COMP_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uScene, uBloom1, uBloom2, uBloom3;
  uniform float uBloom, uExposure, uHdrScale, uTransparent;
  out vec4 fragColor;

  vec3 aces(vec3 x) {
    const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }
  void main() {
    vec4 sc = texture(uScene, vUv);
    vec3 hdr = sc.rgb / uHdrScale;
    vec3 b1 = texture(uBloom1, vUv).rgb / uHdrScale;
    vec3 b2 = texture(uBloom2, vUv).rgb / uHdrScale;
    vec3 b3 = texture(uBloom3, vUv).rgb / uHdrScale;
    // Wide bloom corona keeps rich warm chromaticity instead of washing grey
    vec3 bloom = (b1 * 0.42 + b2 * vec3(0.75, 0.56, 0.42) + b3 * vec3(1.05, 0.62, 0.36)) * uBloom;
    hdr = (hdr + bloom) * uExposure;

    // Subtle studio lens vignette
    vec2 q = vUv - 0.5;
    hdr *= 1.0 - 0.28 * dot(q, q);

    vec3 ldr = pow(aces(hdr), vec3(1.0 / 2.2));
    // Anti-band dither
    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    ldr = clamp(ldr + dither, 0.0, 1.0);

    if (uTransparent > 0.5) {
      float bloomA = clamp(max(bloom.r, max(bloom.g, bloom.b)) * 0.85, 0.0, 1.0);
      float a = clamp(sc.a + bloomA * (1.0 - sc.a), 0.0, 1.0);
      fragColor = vec4(ldr * a, a);
    } else {
      fragColor = vec4(ldr, 1.0);
    }
  }`;

  const progs = {
    floor: program(QUAD_VS, FLOOR_FS, [
      "uInvVP", "uEye", "uBg", "uFloor", "uEmber", "uFrontWorld", "uFloorReflect",
      "uFrontActive", "uHdrScale", "uTransparent", "uModelSpanXZ", "uProgress", "uReflSharp", "uReflBlur"
    ]),
    solid: program(SOLID_VS, SOLID_FS, [
      "uVP", "uFlipY", "uEye", "uClay", "uEmber", "uSweepAxis", "uSweepMin", "uSweepSpan",
      "uFront", "uBand", "uFrontActive", "uMatMix", "uHdrScale", "uHoverPlane", "uHoverStrength"
    ]),
    wire: program(WIRE_VS, WIRE_FS, [
      "uVP", "uSweepAxis", "uSweepMin", "uSweepSpan", "uFront", "uBand", "uFrontActive",
      "uFlipY", "uTime", "uHoverPlane", "uHoverStrength", "uEmber", "uHdrScale"
    ]),
    spark: program(SPARK_VS, SPARK_FS, [
      "uVP", "uSweepAxis", "uSweepMin", "uSweepSpan", "uFront", "uBand", "uFrontActive",
      "uFlipY", "uTime", "uDpr", "uSparks", "uVelBoost",
      "uHoverPlane", "uHoverStrength", "uEmber", "uHdrScale"
    ]),
    trace: program(TRACE_VS, TRACE_FS, [
      "uVP", "uSweepAxis", "uSweepMin", "uSweepSpan", "uFront", "uBand", "uFrontActive",
      "uFlipY", "uTime", "uDpr", "uTraces", "uPointPass",
      "uHoverPlane", "uHoverStrength", "uEmber", "uTrace", "uHdrScale"
    ]),
    thresh: program(QUAD_VS, THRESH_FS, ["uTex", "uTexel", "uHdrScale"]),
    blur: program(QUAD_VS, BLUR_FS, ["uTex", "uStep"]),
    comp: program(QUAD_VS, COMP_FS, ["uScene", "uBloom1", "uBloom2", "uBloom3", "uBloom", "uExposure", "uHdrScale", "uTransparent"]),
  };

  const emptyVao = gl.createVertexArray();

  // ---------------------------------------------------------------- upload model GPU buffers
  function decodeBytes(m) {
    if (m.bytes) return m.bytes;
    const bin = atob(m.data);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  const gpuModels = PAYLOAD.models.map(m => {
    const raw = decodeBytes(m);
    const [szV, szI, szW, szS, szT] = m.sizes;
    let off = 0;
    const vSlice = raw.subarray(off, off + szV); off += szV;
    const iSlice = raw.subarray(off, off + szI); off += szI;
    const wSlice = raw.subarray(off, off + szW); off += szW;
    const sSlice = raw.subarray(off, off + szS); off += szS;
    const tSlice = raw.subarray(off, off + szT);

    // 1. Solid mesh VAO
    const solidVao = gl.createVertexArray();
    gl.bindVertexArray(solidVao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vSlice, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 16, 10);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 16, 13);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, true, 16, 14);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, true, 16, 15);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, iSlice, gl.STATIC_DRAW);

    // 2. Wireframe VAO
    const wireVao = gl.createVertexArray();
    gl.bindVertexArray(wireVao);
    const wbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, wbo);
    gl.bufferData(gl.ARRAY_BUFFER, wSlice, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 12, 9);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 12, 10);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, true, 12, 11);

    // 3. Sparks VAO
    const sparkVao = gl.createVertexArray();
    gl.bindVertexArray(sparkVao);
    const sbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sbo);
    gl.bufferData(gl.ARRAY_BUFFER, sSlice, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 12, 9);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 12, 10);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, true, 12, 11);

    // 4. CAD Traces VAO
    const traceVao = gl.createVertexArray();
    gl.bindVertexArray(traceVao);
    const tbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tbo);
    gl.bufferData(gl.ARRAY_BUFFER, tSlice, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.SHORT, true, 16, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 16, 13);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, true, 16, 14);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, true, 16, 15);

    gl.bindVertexArray(null);
    return {
      label: m.label,
      bounds: m.bounds,
      iCount: m.iCount,
      wCount: m.wCount,
      sCount: m.sCount,
      tCount: m.tCount,
      solidVao, wireVao, sparkVao, traceVao
    };
  });

  // ---------------------------------------------------------------- framebuffers (Scene, Reflection, Bloom Pyramid)
  let W = 0, H = 0, dpr = 1;
  let fbos = null;

  function makeColorFbo(w, h, withDepth) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (useFloatFbo) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rb = null;
    if (withDepth) {
      rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, rb, w, h };
  }

  function destroyFbo(o) {
    if (!o) return;
    gl.deleteFramebuffer(o.fbo);
    gl.deleteTexture(o.tex);
    if (o.rb) gl.deleteRenderbuffer(o.rb);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(2, Math.round(host.clientWidth * dpr));
    const ch = Math.max(2, Math.round(host.clientHeight * dpr));
    if (cw === W && ch === H && fbos) return;
    W = cw; H = ch;
    canvas.width = W; canvas.height = H;
    if (fbos) Object.values(fbos).forEach(destroyFbo);

    const rw = Math.max(2, W >> 1), rh = Math.max(2, H >> 1);
    const b1w = Math.max(2, W >> 1), b1h = Math.max(2, H >> 1);
    const b2w = Math.max(2, W >> 2), b2h = Math.max(2, H >> 2);
    const b3w = Math.max(2, W >> 3), b3h = Math.max(2, H >> 3);

    fbos = {
      scene: makeColorFbo(W, H, true),
      reflRaw: makeColorFbo(rw, rh, true),
      reflTmp: makeColorFbo(rw, rh, false),
      reflSharp: makeColorFbo(rw, rh, false),
      reflBlur: makeColorFbo(b2w, b2h, false),
      reflBlurTmp: makeColorFbo(b2w, b2h, false),
      b1a: makeColorFbo(b1w, b1h, false), b1b: makeColorFbo(b1w, b1h, false),
      b2a: makeColorFbo(b2w, b2h, false), b2b: makeColorFbo(b2w, b2h, false),
      b3a: makeColorFbo(b3w, b3h, false), b3b: makeColorFbo(b3w, b3h, false),
    };
  }

  // ---------------------------------------------------------------- matrices & sweep bounds
  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function lookAtPersp(eye, target, fovY, aspect, zNear, zFar) {
    const zAxis = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const xAxis = normalize3(cross3([0, 1, 0], zAxis));
    const yAxis = cross3(zAxis, xAxis);

    const f = 1.0 / Math.tan(0.5 * fovY);
    const nf = 1.0 / (zNear - zFar);
    const P = [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (zFar + zNear) * nf, -1,
      0, 0, (2 * zFar * zNear) * nf, 0
    ];
    const V = [
      xAxis[0], yAxis[0], zAxis[0], 0,
      xAxis[1], yAxis[1], zAxis[1], 0,
      xAxis[2], yAxis[2], zAxis[2], 0,
      -dot3(xAxis, eye), -dot3(yAxis, eye), -dot3(zAxis, eye), 1
    ];
    // Column-major P * V
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] =
          P[0 * 4 + row] * V[col * 4 + 0] +
          P[1 * 4 + row] * V[col * 4 + 1] +
          P[2 * 4 + row] * V[col * 4 + 2] +
          P[3 * 4 + row] * V[col * 4 + 3];
      }
    }
    return out;
  }

  function invert4(m) {
    const inv = new Float32Array(16);
    inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];
    inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];
    inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];
    inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];
    let det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
    det = Math.abs(det) > 1e-12 ? 1.0 / det : 1.0;
    for (let i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }

  function resolveSweepAxis() {
    const dir = String(cfg.direction || "front-back").toLowerCase().trim();
    if (dir === "front-back") return normalize3([0.0, 0.14, -1.0]);   // +Z (front forks) -> -Z (back)
    if (dir === "back-front") return normalize3([0.0, 0.14,  1.0]);
    if (dir === "left-right") return normalize3([1.0, 0.10,  0.0]);
    if (dir === "right-left") return normalize3([-1.0, 0.10, 0.0]);
    if (dir === "bottom-top" || dir === "up") return [0.0, 1.0, 0.0];
    if (dir === "top-bottom" || dir === "down") return [0.0, -1.0, 0.0];
    const ang = (+dir || 0) * Math.PI / 180;
    return normalize3([Math.sin(ang), 0.12, -Math.cos(ang)]);
  }

  function sweepRange(bounds, axis) {
    let mn = Infinity, mx = -Infinity;
    for (let xi = 0; xi < 2; xi++) {
      for (let yi = 0; yi < 2; yi++) {
        for (let zi = 0; zi < 2; zi++) {
          const d = bounds[xi * 3] * axis[0] + bounds[yi * 3 + 1] * axis[1] + bounds[zi * 3 + 2] * axis[2];
          if (d < mn) mn = d;
          if (d > mx) mx = d;
        }
      }
    }
    return [mn, Math.max(mx - mn, 1e-4)];
  }

  // ---------------------------------------------------------------- interactive state & UI
  let current = Math.max(0, Math.min(gpuModels.length - 1, cfg.start | 0));
  let targetProgress = TEST.progress !== null ? TEST.progress : (cfg.drive === "scroll" ? 0.08 : 0.0);
  let progress = targetProgress;
  let progressVel = 0;
  let playing = cfg.drive === "auto" && TEST.progress === null;
  let autoClock = 0;

  let userYaw = 0, userTilt = 0;
  let dragStart = null;
  const pointer = {
    ndcX: 0, ndcY: 0, smoothX: 0, smoothY: 0,
    inside: false, active: 0,
    sectionPlane: 1.18, sectionStrength: 0
  };

  const hud = shadow.getElementById("hud");
  const bar = shadow.getElementById("bar");
  const trackline = shadow.getElementById("trackline");
  const trackfill = shadow.getElementById("trackfill");
  const pctEl = shadow.getElementById("pct");
  const modeLbl = shadow.getElementById("mode-lbl");
  const hintEl = shadow.getElementById("hint");

  if (!cfg.ui) hud.style.display = "none";
  modeLbl.textContent = cfg.drive === "auto" ? "Reveal" : "Scroll";
  if (cfg.drive !== "scroll") hintEl.innerHTML = "Drag bar to scrub &middot; Hover for section &middot; Drag to turn";
  else hintEl.innerHTML = "Scroll to forge &middot; Hover for section &middot; Drag to turn";

  function syncButtons() {
    [...bar.children].forEach((b, idx) => b.setAttribute("aria-pressed", idx === current ? "true" : "false"));
  }
  if (gpuModels.length > 1) {
    gpuModels.forEach((m, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = m.label;
      b.addEventListener("click", () => showModel(idx));
      bar.appendChild(b);
    });
    syncButtons();
  }

  function showModel(spec) {
    const idx = typeof spec === "number" ? spec : gpuModels.findIndex(m => m.label.toLowerCase() === String(spec).toLowerCase());
    if (idx < 0 || idx >= gpuModels.length || idx === current) return;
    current = idx;
    syncButtons();
    if (cfg.drive !== "scroll") { autoClock = 0; targetProgress = 0; progress = 0; playing = true; }
    host.dispatchEvent(new CustomEvent("change", { detail: { label: gpuModels[current].label, index: current } }));
  }

  // Scrub bar interaction
  let scrubbing = false;
  function scrubAt(clientX) {
    const r = trackline.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
    playing = false;
    targetProgress = p;
    if (opts.page && cfg.drive === "scroll") {
      const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: p * maxS, behavior: "instant" });
    }
  }
  trackline.addEventListener("pointerdown", e => { scrubbing = true; trackline.setPointerCapture(e.pointerId); scrubAt(e.clientX); });
  trackline.addEventListener("pointermove", e => { if (scrubbing) scrubAt(e.clientX); });
  trackline.addEventListener("pointerup", () => { scrubbing = false; });

  // Pointer hover probe + drag-to-orbit on canvas
  canvas.addEventListener("pointermove", e => {
    const r = canvas.getBoundingClientRect();
    pointer.ndcX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    pointer.ndcY = 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2;
    pointer.inside = true;
    if (dragStart) {
      const dx = (e.clientX - dragStart.x) / Math.max(240, Math.min(r.width, r.height));
      const dy = (e.clientY - dragStart.y) / Math.max(240, Math.min(r.width, r.height));
      userYaw = dragStart.yaw - dx * 2.8;
      userTilt = Math.max(-0.12, Math.min(1.05, dragStart.tilt + dy * 1.8));
    }
  });
  canvas.addEventListener("pointerenter", () => { pointer.inside = true; });
  canvas.addEventListener("pointerleave", () => { pointer.inside = false; });
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    dragStart = { x: e.clientX, y: e.clientY, yaw: userYaw, tilt: userTilt };
    canvas.classList.add("dragging");
    canvas.setPointerCapture(e.pointerId);
  });
  const endDrag = () => { dragStart = null; canvas.classList.remove("dragging"); };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // Scroll reading: works both on the standalone sticky page AND inside any tall scroll section in a user's site
  function readScrollProgress() {
    if (opts.page) {
      const maxS = document.documentElement.scrollHeight - window.innerHeight;
      if (maxS > 8) return Math.max(0, Math.min(1, window.scrollY / maxS));
    }
    // Check if host is sticky inside a taller parent container (standard scrollytelling pattern)
    const parent = host.parentElement;
    if (parent && parent !== document.body && parent.clientHeight > host.clientHeight * 1.15) {
      const r = parent.getBoundingClientRect();
      const travel = parent.clientHeight - host.clientHeight;
      return Math.max(0, Math.min(1, -r.top / Math.max(1, travel)));
    }
    // Otherwise map element traversal across the viewport
    const r = host.getBoundingClientRect();
    const total = window.innerHeight + r.height;
    return Math.max(0, Math.min(1, (window.innerHeight - r.top) / Math.max(1, total * 0.82)));
  }

  // Fallback wheel support if drive="scroll" inside a non-scrolling container / iframe
  canvas.addEventListener("wheel", e => {
    if (cfg.drive !== "scroll") return;
    const canPageScroll = (document.documentElement.scrollHeight - window.innerHeight) > 8;
    if (!canPageScroll) {
      e.preventDefault();
      targetProgress = Math.max(0, Math.min(1, targetProgress + e.deltaY * 0.00065));
    }
  }, { passive: false });

  function onKey(e) {
    if (e.key === "ArrowRight" && gpuModels.length > 1) showModel((current + 1) % gpuModels.length);
    else if (e.key === "ArrowLeft" && gpuModels.length > 1) showModel((current + gpuModels.length - 1) % gpuModels.length);
  }
  function onMessage(e) {
    const d = e.data;
    if (!d || typeof d !== "object" || !d.forgeReveal) return;
    if (d.forgeReveal === "seek" && typeof d.progress === "number") api.seek(d.progress);
    else if (d.forgeReveal === "show") showModel(d.model);
    else if (d.forgeReveal === "next") api.next();
    else if (d.forgeReveal === "prev") api.prev();
  }
  if (opts.page) {
    addEventListener("keydown", onKey);
    addEventListener("message", onMessage);
  }

  let visible = true;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.01 });
  io.observe(host);

  // ---------------------------------------------------------------- render passes
  function runBlur(srcTex, tmpFbo, dstFbo, radiusScale) {
    gl.useProgram(progs.blur.p);
    gl.bindVertexArray(emptyVao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, tmpFbo.fbo);
    gl.viewport(0, 0, tmpFbo.w, tmpFbo.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(progs.blur.u.uTex, 0);
    gl.uniform2f(progs.blur.u.uStep, radiusScale / tmpFbo.w, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, dstFbo.fbo);
    gl.viewport(0, 0, dstFbo.w, dstFbo.h);
    gl.bindTexture(gl.TEXTURE_2D, tmpFbo.tex);
    gl.uniform2f(progs.blur.u.uStep, 0.0, radiusScale / dstFbo.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function drawModelPasses(m, vp, eye, sweepAxis, sMin, sSpan, front, frontActive, flipY, hoverPlane, hoverStrength, velBoost) {
    // A. Solidified Clay Mesh (opaque depth-tested)
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    {
      const u = progs.solid.u;
      gl.useProgram(progs.solid.p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform1f(u.uFlipY, flipY);
      gl.uniform3fv(u.uEye, eye);
      gl.uniform3fv(u.uClay, clayLin);
      gl.uniform3fv(u.uEmber, emberLin);
      gl.uniform3fv(u.uSweepAxis, sweepAxis);
      gl.uniform1f(u.uSweepMin, sMin);
      gl.uniform1f(u.uSweepSpan, sSpan);
      gl.uniform1f(u.uFront, front);
      gl.uniform1f(u.uBand, cfg.band);
      gl.uniform1f(u.uFrontActive, frontActive);
      gl.uniform1f(u.uMatMix, cfg.material === "original" ? 0.85 : 0.0);
      gl.uniform1f(u.uHdrScale, hdrScale);
      gl.uniform1f(u.uHoverPlane, hoverPlane);
      gl.uniform1f(u.uHoverStrength, hoverStrength);
      gl.bindVertexArray(m.solidVao);
      gl.drawElements(gl.TRIANGLES, m.iCount, gl.UNSIGNED_INT, 0);
    }

    // B. Additive HDR Emissive Passes (depth-tested against solid mesh, depth writes off)
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // B1. Molten Structural Wireframe
    if (m.wCount > 0) {
      const u = progs.wire.u;
      gl.useProgram(progs.wire.p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform3fv(u.uSweepAxis, sweepAxis);
      gl.uniform1f(u.uSweepMin, sMin);
      gl.uniform1f(u.uSweepSpan, sSpan);
      gl.uniform1f(u.uFront, front);
      gl.uniform1f(u.uBand, cfg.band);
      gl.uniform1f(u.uFrontActive, frontActive);
      gl.uniform1f(u.uFlipY, flipY);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uHoverPlane, hoverPlane);
      gl.uniform1f(u.uHoverStrength, hoverStrength);
      gl.uniform3fv(u.uEmber, emberLin);
      gl.uniform1f(u.uHdrScale, hdrScale);
      gl.bindVertexArray(m.wireVao);
      gl.drawArrays(gl.LINES, 0, m.wCount);
    }

    // B2. Clustered Surface Sintering Sparks
    if (m.sCount > 0 && cfg.sparks > 0) {
      const u = progs.spark.u;
      gl.useProgram(progs.spark.p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform3fv(u.uSweepAxis, sweepAxis);
      gl.uniform1f(u.uSweepMin, sMin);
      gl.uniform1f(u.uSweepSpan, sSpan);
      gl.uniform1f(u.uFront, front);
      gl.uniform1f(u.uBand, cfg.band);
      gl.uniform1f(u.uFrontActive, frontActive);
      gl.uniform1f(u.uFlipY, flipY);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uDpr, flipY < 0 ? dpr * 0.6 : dpr);
      gl.uniform1f(u.uSparks, cfg.sparks);
      gl.uniform1f(u.uVelBoost, velBoost);
      gl.uniform1f(u.uHoverPlane, hoverPlane);
      gl.uniform1f(u.uHoverStrength, hoverStrength);
      gl.uniform3fv(u.uEmber, emberLin);
      gl.uniform1f(u.uHdrScale, hdrScale);
      gl.bindVertexArray(m.sparkVao);
      gl.drawArrays(gl.POINTS, 0, m.sCount);
    }

    // B3. Orthogonal 3D Manhattan CAD Trace Hairlines + Pinprick Glowing Tips
    if (m.tCount > 0 && cfg.traces > 0) {
      const u = progs.trace.u;
      gl.useProgram(progs.trace.p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform3fv(u.uSweepAxis, sweepAxis);
      gl.uniform1f(u.uSweepMin, sMin);
      gl.uniform1f(u.uSweepSpan, sSpan);
      gl.uniform1f(u.uFront, front);
      gl.uniform1f(u.uBand, cfg.band);
      gl.uniform1f(u.uFrontActive, frontActive);
      gl.uniform1f(u.uFlipY, flipY);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uDpr, flipY < 0 ? dpr * 0.6 : dpr);
      gl.uniform1f(u.uTraces, cfg.traces);
      gl.uniform1f(u.uHoverPlane, hoverPlane);
      gl.uniform1f(u.uHoverStrength, hoverStrength);
      gl.uniform3fv(u.uEmber, emberLin);
      gl.uniform3fv(u.uTrace, traceLin);
      gl.uniform1f(u.uHdrScale, hdrScale);
      gl.bindVertexArray(m.traceVao);

      gl.uniform1f(u.uPointPass, 0.0);
      gl.drawArrays(gl.LINES, 0, m.tCount);

      gl.uniform1f(u.uPointPass, 1.0);
      gl.drawArrays(gl.POINTS, 0, m.tCount);
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  let time = 0, prevMs = performance.now(), lastEmitted = -1;

  function step(dt) {
    if (TEST.progress !== null) {
      targetProgress = TEST.progress;
      progress = TEST.progress;
      progressVel = 0;
    } else if (cfg.drive === "scroll" && !scrubbing) {
      targetProgress = readScrollProgress();
    } else if (cfg.drive === "auto" && playing) {
      autoClock += dt;
      const hold = 1.6;
      const cycle = cfg.duration + hold;
      if (cfg.loop) {
        const t = autoClock % cycle;
        targetProgress = Math.min(1, t / Math.max(0.4, cfg.duration));
      } else {
        targetProgress = Math.min(1, autoClock / Math.max(0.4, cfg.duration));
      }
    }

    if (TEST.progress === null) {
      const tau = Math.max(0.015, cfg.smooth);
      const alpha = 1 - Math.exp(-dt / tau);
      const prev = progress;
      progress += (targetProgress - progress) * alpha;
      if (Math.abs(targetProgress - progress) < 0.0004) progress = targetProgress;
      progressVel = Math.abs(progress - prev) / Math.max(dt, 1 / 240);
    }

    // Cursor probe smoothing
    if (TEST.mouse) {
      pointer.ndcX = TEST.mouse[0] * 2 - 1;
      pointer.ndcY = 1 - TEST.mouse[1] * 2;
      pointer.smoothX = pointer.ndcX;
      pointer.smoothY = pointer.ndcY;
      pointer.active = 1;
    } else {
      const mAlpha = 1 - Math.exp(-dt / 0.065);
      pointer.smoothX += (pointer.ndcX - pointer.smoothX) * mAlpha;
      pointer.smoothY += (pointer.ndcY - pointer.smoothY) * mAlpha;
      const want = (pointer.inside && !dragStart) ? 1 : 0;
      pointer.active += (want - pointer.active) * (1 - Math.exp(-dt / 0.14));
    }

    // Update UI bar
    if (cfg.ui) {
      const pct = Math.round(progress * 100);
      trackfill.style.width = `${(progress * 100).toFixed(1)}%`;
      pctEl.textContent = `${pct}%`;
      if (cfg.drive === "scroll" && progress > 0.16) hintEl.style.opacity = "0.24";
    }

    if (Math.abs(progress - lastEmitted) > 0.002) {
      lastEmitted = progress;
      host.dispatchEvent(new CustomEvent("progress", { detail: { progress } }));
    }
  }

  function projectNdc(vp, x, y, z) {
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const cw = Math.max(1e-4, vp[3] * x + vp[7] * y + vp[11] * z + vp[15]);
    return [cx / cw, cy / cw];
  }

  let lastDt = 1 / 60;

  function draw() {
    resize();
    const m = gpuModels[current];
    const b = m.bounds; // [xmin, ymin, zmin, xmax, ymax, zmax]
    const aspect = W / Math.max(1, H);

    // Camera framing: pull back slightly on narrow portrait screens so forks & counterweight stay framed
    const portraitFit = aspect < 1.0 ? 1.0 / Math.max(0.52, Math.pow(aspect, 0.62)) : 1.0;
    const dist = (3.45 / Math.max(0.25, cfg.scale)) * portraitFit;
    const targetY = (b[4] - b[1]) * 0.50;

    const px = pointer.active * pointer.smoothX * cfg.parallax;
    const py = pointer.active * pointer.smoothY * cfg.parallax * 0.55;
    const yaw = cfg.yaw + userYaw + cfg.spin * time - px;
    const tilt = Math.max(0.03, Math.min(1.25, cfg.tilt + userTilt + py));

    const eye = [
      Math.sin(yaw) * Math.cos(tilt) * dist,
      targetY + Math.sin(tilt) * dist,
      Math.cos(yaw) * Math.cos(tilt) * dist
    ];
    const target = [0, targetY, 0];
    const vp = lookAtPersp(eye, target, 36 * Math.PI / 180, aspect, 0.15, 22.0);
    const invVp = invert4(vp);

    const sweepAxis = resolveSweepAxis();
    const [sMin, sSpan] = sweepRange(b, sweepAxis);
    const front = -0.05 + progress * 1.21;    // -0.05 at 0%, +1.16 at 100%

    // Compute 3D Hover Section Plane by projecting cursor onto the model's projected 3D sweep axis
    const n0 = projectNdc(vp, sweepAxis[0] * sMin, targetY * 0.85, sweepAxis[2] * sMin);
    const n1 = projectNdc(vp, sweepAxis[0] * (sMin + sSpan), targetY * 0.85, sweepAxis[2] * (sMin + sSpan));
    const sdx = n1[0] - n0[0], sdy = n1[1] - n0[1];
    const slen2 = Math.max(1e-4, sdx * sdx + sdy * sdy);
    const tProj = ((pointer.smoothX - n0[0]) * sdx + (pointer.smoothY - n0[1]) * sdy) / slen2;
    const tClamp = Math.max(0, Math.min(1, tProj));
    const perpDist = Math.hypot(
      (pointer.smoothX - (n0[0] + sdx * tClamp)) * Math.min(1.0, aspect),
      pointer.smoothY - (n0[1] + sdy * tClamp)
    );

    if (TEST.section !== null) {
      pointer.sectionPlane = TEST.section;
      pointer.sectionStrength = cfg.hoverProbe > 0 ? 1 : 0;
    } else if (TEST.mouse !== null) {
      pointer.sectionPlane = Math.max(0.02, Math.min(0.98, tProj));
      pointer.sectionStrength = cfg.hoverProbe > 0 ? 1 : 0;
    } else {
      const overModel = cfg.hoverProbe > 0 && pointer.inside && !dragStart
        && tProj > -0.14 && tProj < 1.12 && perpDist < 0.46 && front > 0.08;
      const wantPlane = overModel ? Math.max(0.02, Math.min(1.02, tProj)) : 1.18;
      const wantStr = overModel ? Math.min(1.0, cfg.hoverProbe) : 0.0;
      const kP = 1 - Math.exp(-lastDt / 0.085);
      const kS = 1 - Math.exp(-lastDt / 0.12);
      pointer.sectionPlane += (wantPlane - pointer.sectionPlane) * kP;
      pointer.sectionStrength += (wantStr - pointer.sectionStrength) * kS;
    }

    const hoverPlane = pointer.sectionPlane;
    const hoverStrength = pointer.sectionStrength;

    // Effective active frontier position on studio floor (scroll wave or hover section plane)
    const hoverSlicing = hoverStrength * (hoverPlane < front ? 1.0 : 0.0);
    const frontActive = Math.max(
      Math.min(smoothstepJS(0.005, 0.07, progress), smoothstepJS(1.0, 0.91, progress)),
      hoverSlicing * 0.85
    );
    const activeFront = front * (1 - hoverSlicing) + Math.min(front, hoverPlane) * hoverSlicing;
    const frontCoord = sMin + Math.max(0, Math.min(1, activeFront)) * sSpan;
    const frontWorld = [sweepAxis[0] * frontCoord, 0.0, sweepAxis[2] * frontCoord];
    const velBoost = Math.min(1.5, progressVel * 1.6);

    // 1. Render Planar Floor Reflection into half-res HDR buffer (if floor active & transparent=false)
    if (!transparent && cfg.floorReflect > 0.001) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbos.reflRaw.fbo);
      gl.viewport(0, 0, fbos.reflRaw.w, fbos.reflRaw.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawModelPasses(m, vp, eye, sweepAxis, sMin, sSpan, front, frontActive, -1.0, hoverPlane, hoverStrength, velBoost);

      // Anisotropic glossy floor blur (sharp contact buffer + wide deep reflection buffer)
      runBlur(fbos.reflRaw.tex, fbos.reflTmp, fbos.reflSharp, 1.15);
      runBlur(fbos.reflSharp.tex, fbos.reflBlurTmp, fbos.reflBlur, 2.65);
    }

    // 2. Render Main HDR Scene (Studio Floor + Solid Clay + Molten Wireframe + Sparks + CAD Traces)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos.scene.fbo);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 2a. Studio Backdrop & Reflective Floor Quad
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    {
      const u = progs.floor.u;
      gl.useProgram(progs.floor.p);
      gl.uniformMatrix4fv(u.uInvVP, false, invVp);
      gl.uniform3fv(u.uEye, eye);
      gl.uniform3fv(u.uBg, bgLin);
      gl.uniform3fv(u.uFloor, floorLin);
      gl.uniform3fv(u.uEmber, emberLin);
      gl.uniform3fv(u.uFrontWorld, frontWorld);
      gl.uniform1f(u.uFloorReflect, cfg.floorReflect);
      gl.uniform1f(u.uFrontActive, frontActive);
      gl.uniform1f(u.uHdrScale, hdrScale);
      gl.uniform1f(u.uTransparent, transparent ? 1.0 : 0.0);
      gl.uniform2f(u.uModelSpanXZ, Math.max(0.2, (b[3] - b[0]) * 0.55), Math.max(0.2, (b[5] - b[2]) * 0.55));
      gl.uniform1f(u.uProgress, progress);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fbos.reflSharp.tex); gl.uniform1i(u.uReflSharp, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fbos.reflBlur.tex);  gl.uniform1i(u.uReflBlur, 1);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.depthMask(true);

    // 2b. 3D Model Passes (above floor)
    drawModelPasses(m, vp, eye, sweepAxis, sMin, sSpan, front, frontActive, 1.0, hoverPlane, hoverStrength, velBoost);

    // 3. Multi-Scale Optical HDR Bloom Pyramid
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos.b1a.fbo);
    gl.viewport(0, 0, fbos.b1a.w, fbos.b1a.h);
    gl.useProgram(progs.thresh.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fbos.scene.tex);
    gl.uniform1i(progs.thresh.u.uTex, 0);
    gl.uniform2f(progs.thresh.u.uTexel, 1.0 / W, 1.0 / H);
    gl.uniform1f(progs.thresh.u.uHdrScale, hdrScale);
    gl.bindVertexArray(emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    runBlur(fbos.b1a.tex, fbos.b1b, fbos.b1a, 1.25);
    runBlur(fbos.b1a.tex, fbos.b2b, fbos.b2a, 1.65);
    runBlur(fbos.b2a.tex, fbos.b3b, fbos.b3a, 2.15);

    // 4. Final ACES Filmic Composite to Canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    {
      const u = progs.comp.u;
      gl.useProgram(progs.comp.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fbos.scene.tex); gl.uniform1i(u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fbos.b1a.tex);   gl.uniform1i(u.uBloom1, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fbos.b2a.tex);   gl.uniform1i(u.uBloom2, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, fbos.b3a.tex);   gl.uniform1i(u.uBloom3, 3);
      gl.uniform1f(u.uBloom, cfg.bloom);
      gl.uniform1f(u.uExposure, cfg.exposure);
      gl.uniform1f(u.uHdrScale, hdrScale);
      gl.uniform1f(u.uTransparent, transparent ? 1.0 : 0.0);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.depthMask(true);
  }

  function smoothstepJS(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  let raf = 0, dead = false;
  function frame(ms) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(1 / 240, (ms - prevMs) / 1000));
    prevMs = ms;
    lastDt = dt;
    if (!visible) return;
    if (TEST.freeze !== null) {
      time = TEST.freeze;
      step(1 / 60);
    } else {
      time += dt;
      step(dt);
    }
    draw();
  }
  raf = requestAnimationFrame(frame);

  const api = {
    seek(p) { playing = false; targetProgress = Math.max(0, Math.min(1, +p || 0)); },
    play() { cfg.drive = "auto"; playing = true; },
    pause() { playing = false; },
    show: showModel,
    next() { showModel((current + 1) % gpuModels.length); },
    prev() { showModel((current + gpuModels.length - 1) % gpuModels.length); },
    get progress() { return progress; },
    get labels() { return gpuModels.map(m => m.label); },
    get current() { return gpuModels[current].label; },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      if (opts.page) { removeEventListener("keydown", onKey); removeEventListener("message", onMessage); }
      if (fbos) Object.values(fbos).forEach(destroyFbo);
      const lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
    }
  };
  return api;
}

// .fr binary file: "FRV1", uint32 header length, JSON { config, models: [meta...] }, then concatenated model blobs
function parseFile(buf) {
  const dv = new DataView(buf);
  if (buf.byteLength < 8 || String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== "FRV1") {
    throw new Error("not a forge-reveal (.fr) file");
  }
  const hlen = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hlen)));
  let offset = 8 + hlen;
  const models = head.models.map(meta => {
    const total = meta.sizes.reduce((a, b) => a + b, 0);
    const bytes = new Uint8Array(buf, offset, total);
    offset += total;
    return Object.assign({}, meta, { bytes });
  });
  return { config: head.config || {}, models };
}

class ForgeReveal extends HTMLElement {
  connectedCallback() {
    if (this._started) return;
    this._started = true;
    const go = () => this._load();
    if (!this.hasAttribute("src") && document.readyState === "loading") {
      addEventListener("DOMContentLoaded", go, { once: true });
    } else {
      go();
    }
  }
  disconnectedCallback() {
    if (this._api) { this._api.destroy(); this._api = null; }
    this._started = false;
  }
  async _load() {
    const shadow = this.shadowRoot || this.attachShadow({ mode: "open" });
    shadow.innerHTML = "<style>" + CSS + "</style>" + HTML;
    let payload;
    try {
      const src = this.getAttribute("src");
      if (src) {
        const res = await fetch(src);
        if (!res.ok) throw new Error(res.status + " loading " + src);
        payload = parseFile(await res.arrayBuffer());
      } else {
        payload = JSON.parse(this.querySelector('script[type="application/json"]').textContent);
      }
    } catch (e) {
      const err = shadow.getElementById("err");
      err.textContent = "Could not load the 3D reveal data.";
      err.style.display = "grid";
      console.error("forge-reveal:", e);
      return;
    }
    if (!this.isConnected) return;
    const page = this.hasAttribute("page");
    this._api = mount(this, shadow, payload, {
      page,
      query: page ? new URLSearchParams(location.search) : null,
      attrs: [...this.attributes].map(a => [a.name, a.value])
    });
    if (this._api) this.dispatchEvent(new CustomEvent("ready"));
  }
  seek(p) { if (this._api) this._api.seek(p); }
  play() { if (this._api) this._api.play(); }
  pause() { if (this._api) this._api.pause(); }
  show(m) { if (this._api) this._api.show(m); }
  next() { if (this._api) this._api.next(); }
  prev() { if (this._api) this._api.prev(); }
  get progress() { return this._api ? this._api.progress : 0; }
  set progress(p) { if (this._api) this._api.seek(p); }
  get labels() { return this._api ? this._api.labels : []; }
  get current() { return this._api ? this._api.current : null; }
}

customElements.define("forge-reveal", ForgeReveal);
})();
