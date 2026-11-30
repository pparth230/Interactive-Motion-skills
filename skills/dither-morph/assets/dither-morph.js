/*! dither-morph: an interactive halftone of 3D models, as a <dither-morph> element. MIT licence.
    <script src="dither-morph.js"></script>
    <dither-morph src="models.dm" style="height: 70vh"></dither-morph>
   Any setting can be an attribute (pitch="4" angle="45" background="transparent" ui="false" auto-cycle="6").
   Methods: el.show("Label" or index), el.next(), el.prev(). Properties: el.labels, el.current.
   Events: "ready", "change" (detail: { label, index }). */
(function () {
"use strict";
if (typeof customElements === "undefined" || customElements.get("dither-morph")) return;

const CSS = `
  :host { display: block; position: relative; width: 100%; height: 480px; overflow: hidden; background: var(--bg, transparent); }
  :host([hidden]) { display: none; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: crosshair; touch-action: pan-y; }
  /* controls stay in the middle two thirds, never pinned to a corner */
  #bar { position: absolute; left: 50%; bottom: 5%; transform: translateX(-50%); max-width: 66%;
         background: var(--bg-solid); padding: 6px;
         display: flex; flex-wrap: wrap; justify-content: center; gap: 6px;
         font: 12px/1 ui-monospace, "Cascadia Mono", Consolas, monospace; letter-spacing: .08em; text-transform: uppercase; }
  #bar button { all: unset; cursor: pointer; padding: 8px 12px; color: var(--fg); border: 1px solid var(--fg); opacity: .55; }
  #bar button:hover { opacity: .85; }
  #bar button[aria-pressed="true"] { opacity: 1; background: var(--fg); color: var(--bg-solid); }
  #bar button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  #tune { position: absolute; left: 50%; bottom: calc(5% + 58px); transform: translateX(-50%); max-width: 66%;
          display: flex; align-items: center; gap: 10px; color: var(--fg); background: var(--bg-solid); padding: 6px 12px;
          font: 11px/1 ui-monospace, "Cascadia Mono", Consolas, monospace; letter-spacing: .08em; text-transform: uppercase; }
  #tune input { width: 160px; accent-color: var(--fg); }
  #tune output { min-width: 3.5em; }
  #err { position: absolute; inset: 0; display: none; place-items: center; font: 14px ui-monospace, monospace; color: var(--fg, #141414); }
`;
const HTML = `<canvas id="c"></canvas>
<div id="tune"><label for="rr">Repel size</label><input id="rr" type="range" min="0.02" max="0.3" step="0.005"><output id="rv"></output></div>
<div id="bar"></div>
<div id="err">This needs a browser with WebGL2.</div>`;

// One viewer. host = the <dither-morph> element, shadow = its shadow root, PAYLOAD = { count, config, models }.
function mount(host, shadow, PAYLOAD, opts) {
  /* dither-morph viewer: a halftone of a 3D point cloud.
     What you see is a regular screen grid of round dots; each dot's SIZE is the tone at its spot
     (large and merging in shadow, tiny in light, fading out at the silhouette).
     Underneath, the model is a cloud of points drawn into a small hidden tone picture; changing
     model slides every point to its partner on the next model (same index = same region, see
     build.py kd_order), and the dots grow and shrink as the cloud passes under them.
     The cursor pushes the dots themselves apart, like a soft lens. */

  const DEFAULTS = {
    background: "#ffffff",          // "#hex" or "transparent"
    ramp: ["#141414"],              // dot colours, dark tone -> light tone; one colour = classic halftone
    accent: "#141414",              // colour of some pushed dots
    invert: null,                   // true = lit areas get the big dots (for dark backgrounds). null = decide from colours
    pitch: 5,                       // distance between dots, CSS px
    maxDot: 0.62,                   // radius of the biggest dot as a fraction of the pitch (0.5 = just touching, 0.71 = solid)
    minDot: 0.03,                   // tone still given to the lightest parts of the surface, so lit sides keep faint dots
    angle: 0,                       // grid angle in degrees (45 = classic print screen)
    gamma: 1.5,                     // above 1 = lighter overall, only the shadows stay heavy; below 1 = heavier
    scale: 0.9,                     // model size as a fraction of the shorter side
    contrast: 1.15,
    rim: null,                      // edge light (+) or edge dark (-); null = fade towards the background
    light: [-0.55, 0.65, 0.52],     // from upper left, towards the viewer
    spin: 0.14,                     // turntable speed, radians per second (0 = still)
    tilt: 0.38,                     // looking down on the model, radians
    yaw: 0.6,                       // starting turn
    hoverRadius: 0.09,              // size of the pushed region, fraction of the shorter side (the on-page slider)
    hoverPush: 0.4,                 // how far dots move apart (0.4 = centre spread 1.4x)
    hoverTint: 0.0,                 // share of pushed dots that take the accent colour
    hoverTrail: 0.5,                // seconds the disturbance lingers behind the cursor
    morphSeconds: 2.6,
    morphStagger: 0.6,              // 0 = all points leave together, 1 = long wave
    morphSwirl: 0.4,                // how much the paths curve
    morphSpin: 0.9,                 // extra turn during a morph, radians
    autoCycle: 0,                   // seconds between automatic model changes (0 = off)
    smooth: 0.07,                   // seconds over which tone is blended, to stop dots flickering as the model turns (0 = off)
    ui: true,                       // model buttons (and the slider, see tune)
    tune: null,                     // the repel-size slider: a tuning aid. null = only on the standalone page
    start: 0
  };

  // settings: defaults, then the data file's, then the element's attributes, then (standalone page only) the address bar
  const cfg = Object.assign({}, DEFAULTS, PAYLOAD.config || {});
  const qs = opts.query || new URLSearchParams("");
  const KEYS = {}; for (const k in DEFAULTS) KEYS[k.toLowerCase()] = k;
  for (const [k0, v] of [...(opts.attrs || []), ...qs]) {
    const k = KEYS[String(k0).toLowerCase().replace(/-/g, "")];      // hover-radius, hoverRadius and hoverradius all work
    if (!k) continue;
    const d = DEFAULTS[k];
    if (Array.isArray(d)) cfg[k] = v.split(",").map(s => (isNaN(+s) ? s : +s));
    else if (v === "true" || v === "false") cfg[k] = v === "true";
    else cfg[k] = isNaN(+v) ? v : +v;
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) { cfg.spin = 0; cfg.morphSwirl = 0; cfg.morphSpin = 0; cfg.morphSeconds = Math.min(cfg.morphSeconds, 0.8); }

  // test hooks: ?freeze=2.0&mouse=0.5,0.45&morph=1,0.5 gives a fixed, repeatable picture;
  // ?sim=3&sweep=0.3,0.5,0.6,0.5 runs the real loop for 3 s (cursor gliding along the sweep) and then holds
  const TEST = {
    sim: qs.has("sim") ? +qs.get("sim") : null,
    sweep: qs.has("sweep") ? qs.get("sweep").split(",").map(Number) : null,
    freeze: qs.has("freeze") ? +qs.get("freeze") : null,
    mouse: qs.has("mouse") ? qs.get("mouse").split(",").map(Number) : null,
    morph: qs.has("morph") ? qs.get("morph").split(",").map(Number) : null
  };

  const hex = h => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map(c => c + c).join("");
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const transparent = cfg.background === "transparent";
  const bg = transparent ? [1, 1, 1] : hex(cfg.background);
  const ramp = cfg.ramp.slice(0, 8).map(hex);
  const accent = hex(cfg.accent);
  const darkBg = transparent ? false : lum(bg) < 0.4;
  const invert = cfg.invert !== null ? !!cfg.invert : darkBg;
  const rim = cfg.rim !== null ? +cfg.rim : (darkBg ? -0.3 : 0.3);   // edges fade towards the background
  const fgCss = darkBg ? cfg.ramp[cfg.ramp.length - 1] : cfg.ramp[0];
  const root = host.style;
  root.setProperty("--bg", transparent ? "transparent" : cfg.background);
  root.setProperty("--bg-solid", transparent ? "#fff" : cfg.background);
  root.setProperty("--fg", fgCss);
  root.setProperty("--accent", cfg.accent);

  const canvas = shadow.getElementById("c");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, depth: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) { shadow.getElementById("err").style.display = "grid"; return null; }

  // ---------------------------------------------------------------- shaders
  const TRAIL = 12;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPosA; layout(location=1) in vec3 aNrmA; layout(location=2) in float aLumA;
  layout(location=3) in vec3 aPosB; layout(location=4) in vec3 aNrmB; layout(location=5) in float aLumB;
  uniform mat3 uRot;
  uniform float uDist, uFocal, uAspect;
  uniform vec2 uFit;                 // share of the tone picture that the canvas covers
  uniform float uMorph, uStagger, uSwirl;
  uniform float uCover, uRim, uContrast;
  uniform vec3 uLight;
  out float vShade;

  uint pcg(uint v){ uint s = v*747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }

  void main(){
    uint id = uint(gl_VertexID);
    vec3 rnd = vec3(pcg(id), pcg(id ^ 0x9e3779b9u), pcg(id * 3u + 7u)) / 4294967295.0;

    // --- morph: each point leaves on its own beat (a bottom-to-top wave plus chance),
    //     eases out and in, and travels on a curved path instead of a straight line.
    float sweep = clamp(aPosA.y * 0.5 + 0.5, 0.0, 1.0);
    float delay = uStagger * (0.5 * rnd.x + 0.5 * sweep);
    float t = clamp(uMorph * (1.0 + uStagger) - delay, 0.0, 1.0);
    float e = t*t*t*(t*(6.0*t - 15.0) + 10.0);
    float fly = 4.0 * e * (1.0 - e);
    vec3 d = aPosB - aPosA;
    vec3 mid = aPosA + 0.5 * d;
    vec3 flow = vec3(sin(2.3*mid.y + 1.3) + cos(1.7*mid.z), sin(2.1*mid.z + 0.4) + cos(1.9*mid.x), sin(1.9*mid.x + 2.2) + cos(2.2*mid.y));
    vec3 axis = normalize(flow * 0.7 + (rnd * 2.0 - 1.0) * 0.45 + vec3(0.0, 1e-3, 0.0));
    vec3 p = mix(aPosA, aPosB, e) + fly * uSwirl * (cross(d, axis) * 0.7 + axis * 0.05 * min(1.0, length(d) * 4.0));
    vec3 n = normalize(mix(aNrmA, aNrmB, e) + vec3(0.0, 1e-4, 0.0));
    float lumi = mix(aLumA, aLumB, e);

    vec3 vp = uRot * p;
    vec3 vn = uRot * n;
    vec2 s = vp.xy * uFocal / (uDist - vp.z);       // screen position; y in -1..1, x in -aspect..aspect

    float diff = clamp(dot(vn, uLight) * 0.5 + 0.5, 0.0, 1.0); diff *= diff;
    float fres = pow(1.0 - clamp(vn.z, 0.0, 1.0), 3.0);
    float sh = (0.06 + 0.94 * diff) * mix(0.45, 1.0, lumi) + uRim * fres;
    vShade = clamp((sh - 0.5) * uContrast + 0.5, 0.0, 1.0);
    float depth = clamp(0.5 - vp.z / 3.2, 0.0, 1.0);

    // back of the model is hidden while it is whole, shown while points are in flight;
    // flying points shrink to a single texel so the cloud thins and the dots under it shrink
    bool hide = vn.z < mix(-0.12, -2.0, fly);
    vec2 ndc = (vec2(s.x / uAspect, s.y) * 0.5 + 0.5) * uFit * 2.0 - 1.0;
    gl_PointSize = mix(uCover, 1.0, clamp(fly * 1.3, 0.0, 1.0));
    gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(ndc, depth * 2.0 - 1.0, 1.0);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in float vShade;
  out vec4 o;
  void main(){ o = vec4(vShade, 0.0, 0.0, 1.0); }`;    // r = light, a = "surface here"

  const POST_VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const POST_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uTex;            // tone picture, smoothed on lookup
  uniform vec2 uRes, uTexPx;         // canvas size; size the tone picture covers, both in device px
  uniform float uPitch, uMaxDot, uMinDot, uGamma, uTime, uRadius, uPush, uTint, uBgA;
  uniform vec2 uGridX;               // grid direction (cos, sin of the angle)
  uniform vec3 uTrail[${TRAIL}];
  uniform vec3 uRamp[8]; uniform int uRampN, uInvert;
  uniform vec3 uBg, uAccent;
  out vec4 o;

  vec2 hash2(ivec2 c){
    uvec2 q = uvec2(c) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u;
    return vec2(float(n >> 16u), float((n * 48271u) >> 16u)) / 65535.0;
  }
  // how far the cursor pushes a spot (device px), and how strongly it is affected (0..1)
  vec3 push(vec2 p){
    vec2 s = (p / uRes * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
    vec2 off = vec2(0.0); float dis = 0.0;
    for (int i = 0; i < ${TRAIL}; i++) {
      vec3 m = uTrail[i];
      vec2 dd = s - m.xy;
      float f = m.z * exp(-dot(dd, dd) / (uRadius * uRadius));
      off += dd * f; dis += f;
    }
    off /= max(1.0, dis);            // overlapping trail samples share the push instead of adding up
    return vec3(off * uPush * uRes.y * 0.5, clamp(dis, 0.0, 1.0));
  }

  void main(){
    vec2 f = gl_FragCoord.xy;
    vec2 g = f; g = f - push(g).xy; g = f - push(g).xy; g = f - push(g).xy;   // where this spot was before the push
    mat2 R = mat2(uGridX.x, -uGridX.y, uGridX.y, uGridX.x);   // screen -> grid
    mat2 Rt = mat2(uGridX.x, uGridX.y, -uGridX.y, uGridX.x);  // grid -> screen
    ivec2 base = ivec2(floor(R * g / uPitch));
    float ink = 0.0; vec3 col = uRamp[0];
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      ivec2 cell = base + ivec2(i, j);
      vec2 c = Rt * ((vec2(cell) + 0.5) * uPitch);            // the dot's home
      vec2 q = vec2(0.25 * uPitch, 0.0);                      // four smoothed reads = the whole dot's patch
      vec4 t = 0.25 * (texture(uTex, (c + q.xy) / uTexPx) + texture(uTex, (c - q.xy) / uTexPx)
                     + texture(uTex, (c + q.yx) / uTexPx) + texture(uTex, (c - q.yx) / uTexPx));
      if (t.a < 0.03) continue;
      // Clamp: light and cover are stored and blended as separate 8-bit values, so their ratio can land a
      // hair above 1 on bright, thinly covered edges. A negative tone into pow() is undefined and showed up
      // as black squares flashing for a frame.
      float shade = clamp(t.r / max(t.a, 1e-3), 0.0, 1.0);
      float tone = clamp(uInvert == 1 ? shade : 1.0 - shade, 0.0, 1.0);
      tone = clamp(mix(uMinDot, 1.0, pow(max(tone, 1e-4), uGamma)) * smoothstep(0.0, 0.85, t.a), 0.0, 1.0);   // thin cover = small dot: soft silhouette
      vec3 pu = push(c);
      vec2 h = hash2(cell);
      vec2 cd = c + pu.xy * (0.94 + 0.12 * h.x)
                  + pu.z * uPitch * 0.12 * vec2(sin(uTime * 2.3 + h.y * 6.283), cos(uTime * 1.9 + h.x * 6.283));
      float r = uPitch * uMaxDot * sqrt(tone) * (1.0 + 0.45 * uPush * pu.z);      // pushed dots swell a touch
      float m = clamp(1.0 - smoothstep(r - 0.75, r + 0.75, distance(f, cd)), 0.0, 1.0);
      if (r > 0.0 && m > ink) {
        ink = m;
        float v = shade * float(uRampN - 1);
        col = uRamp[clamp(int(floor(v + 0.5)), 0, uRampN - 1)];
        if (pu.z * uTint > h.y) col = uAccent;
      }
    }
    o = vec4(mix(uBg * uBgA, col, ink), mix(uBgA, 1.0, ink));
  }`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const pts = program(VS, FS);
  const post = program(POST_VS, POST_FS);
  const copy = program(POST_VS, `#version 300 es
  precision highp float;
  uniform sampler2D uTex; uniform vec2 uSize;
  out vec4 o;
  void main(){ o = texture(uTex, gl_FragCoord.xy / uSize); }`);

  // ---------------------------------------------------------------- data
  const COUNT = PAYLOAD.count, STRIDE = 12;
  const models = PAYLOAD.models.map(m => {
    let bytes = m.bytes;                                   // from a .dm file; the standalone page carries base64 instead
    if (!bytes) { const bin = atob(m.data); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    return { label: m.label, buf };
  });
  PAYLOAD.models.forEach(m => { m.data = null; m.bytes = null; });

  const vaos = new Map();
  function pairVao(a, b) {
    const key = a + ":" + b;
    if (vaos.has(key)) return vaos.get(key);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    [[a, 0], [b, 3]].forEach(([m, loc]) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, models[m].buf);
      gl.enableVertexAttribArray(loc);     gl.vertexAttribPointer(loc, 3, gl.SHORT, true, STRIDE, 0);
      gl.enableVertexAttribArray(loc + 1); gl.vertexAttribPointer(loc + 1, 3, gl.BYTE, true, STRIDE, 6);
      gl.enableVertexAttribArray(loc + 2); gl.vertexAttribPointer(loc + 2, 1, gl.UNSIGNED_BYTE, true, STRIDE, 9);
    });
    gl.bindVertexArray(null);
    vaos.set(key, vao);
    return vao;
  }

  // ---------------------------------------------------------------- tone picture
  const SS = 3;                      // tone texels per dot pitch, so a dot reads an average, not one sample
  const fbo = gl.createFramebuffer(), tex = gl.createTexture(), depthBuf = gl.createRenderbuffer();
  const histFbo = gl.createFramebuffer(), hist = gl.createTexture();   // tone blended over the last few frames
  let histFresh = true, lastDt = 1 / 60;
  let W = 0, H = 0, dpr = 1, cover = 3, pitch = 5, texel = 2.5, lw = 1, lh = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = Math.max(1, Math.round(canvas.clientWidth * dpr)), ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (cw === W && ch === H) return;
    W = canvas.width = cw; H = canvas.height = ch;
    pitch = Math.max(2, cfg.pitch * dpr); texel = pitch / SS;
    lw = Math.ceil(W / texel); lh = Math.ceil(H / texel);
    // each point must cover its share of the surface: (surface in texels) / (points), with overlap to spare
    const r = cfg.scale * Math.min(W, H) / 2 / texel;
    cover = Math.max(2, Math.min(10, Math.ceil(Math.sqrt(4 * Math.PI * r * r / (0.55 * COUNT)))));
    for (const t of [tex, hist]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, histFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hist, 0);
    histFresh = true;
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuf);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, lw, lh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuf);
  }

  // ---------------------------------------------------------------- state
  const clampI = i => ((i % models.length) + models.length) % models.length;
  let from = clampI(cfg.start | 0), to = from, morphT = 1, queued = null, lastChange = 0, clock = 0;
  let yaw = cfg.yaw, pitchA = cfg.tilt, yawVel = 0, dragging = false, lastX = 0, lastY = 0;
  const trail = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0, s: 0 }));
  const pointer = { x: 0, y: 0, inside: false, seen: false };
  let dropAt = { x: 1e9, y: 1e9 }, dropSlot = 1;

  function show(target) {
    let i = typeof target === "string" ? models.findIndex(m => m.label.toLowerCase() === target.toLowerCase()) : target;
    if (i < 0 || i == null || isNaN(i)) return;
    i = clampI(i);
    lastChange = clock;
    if (morphT < 1) { queued = i; return; }       // finish the current move first, then go on
    if (i === to) return;
    from = to; to = i; morphT = 0; queued = null;
    syncButtons();
    host.dispatchEvent(new CustomEvent("change", { detail: { label: models[to].label, index: to } }));
  }
  const next = () => show((queued ?? to) + 1), prev = () => show((queued ?? to) - 1);
  const api = { show, next, prev, config: cfg, get current() { return models[to].label; }, labels: models.map(m => m.label) };
  const onMessage = ev => {      // a page in an iframe can be driven from outside: postMessage({ ditherMorph: "show", model: "Mouse" }, "*")
    const d = ev.data; if (!d || !d.ditherMorph) return;
    if (d.ditherMorph === "show") show(d.model); else if (d.ditherMorph === "next") next(); else if (d.ditherMorph === "prev") prev();
  };
  const onKey = e => { if (e.key === "ArrowRight") { next(); syncButtons(); } else if (e.key === "ArrowLeft") { prev(); syncButtons(); } };
  if (opts.page) { window.DitherMorph = api; addEventListener("message", onMessage); addEventListener("keydown", onKey); }

  const bar = shadow.getElementById("bar");
  function syncButtons() { [...bar.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === (queued ?? to)))); }
  if (cfg.ui && models.length > 1) {
    models.forEach((m, i) => { const b = document.createElement("button"); b.textContent = m.label; b.onclick = () => { show(i); syncButtons(); }; bar.appendChild(b); });
    syncButtons();
  } else bar.remove();
  const tune = shadow.getElementById("tune"), rr = shadow.getElementById("rr"), rv = shadow.getElementById("rv");
  if (cfg.ui && (cfg.tune === null ? !!opts.page : cfg.tune)) {
    const showR = () => { rv.textContent = (+cfg.hoverRadius).toFixed(3); };
    rr.value = cfg.hoverRadius; showR();
    rr.addEventListener("input", () => { cfg.hoverRadius = +rr.value; showR(); });
  } else tune.remove();

  function toScene(e) {
    const r = canvas.getBoundingClientRect(), asp = W / H;
    return { x: ((e.clientX - r.left) / r.width * 2 - 1) * asp, y: -((e.clientY - r.top) / r.height * 2 - 1) };
  }
  canvas.addEventListener("pointermove", e => {
    const p = toScene(e);
    if (!pointer.seen) { trail[0].x = p.x; trail[0].y = p.y; pointer.seen = true; }
    pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      yaw += dx * 0.008; pitchA = Math.max(-1.2, Math.min(1.2, pitchA + dy * 0.006));
      yawVel = dx * 0.008 * 60;
    }
  });
  canvas.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY; yawVel = 0;
    const p = toScene(e); pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
    if (!pointer.seen) { trail[0].x = p.x; trail[0].y = p.y; pointer.seen = true; }
    if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId);
  });
  const release = e => { dragging = false; if (e.pointerType !== "mouse") pointer.inside = false; };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", () => { pointer.inside = false; });

  // ---------------------------------------------------------------- frame
  let visible = true;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
  io.observe(canvas);
  let prevMs = performance.now(), time = 0;
  const radiusScene = () => cfg.hoverRadius * 2 * Math.min(1, W / H);

  function step(dt) {
    clock += dt;
    // model change
    if (morphT < 1) {
      morphT = Math.min(1, morphT + dt / cfg.morphSeconds * (queued !== null ? 2.5 : 1));
      if (morphT >= 1) { from = to; if (queued !== null && queued !== to) { const q = queued; queued = null; show(q); } else { queued = null; } syncButtons(); }
    } else if (cfg.autoCycle > 0 && models.length > 1 && clock - lastChange > cfg.autoCycle) { next(); syncButtons(); }

    // turning: drag throws it, then it settles back to the slow turntable
    if (!dragging) {
      yawVel += (cfg.spin - yawVel) * (1 - Math.exp(-dt * 1.6));
      const kick = morphT < 1 ? Math.sin(Math.PI * morphT) * Math.PI / 2 * cfg.morphSpin / cfg.morphSeconds : 0;
      yaw += (yawVel + kick) * dt;
      pitchA += (cfg.tilt - pitchA) * (1 - Math.exp(-dt * 0.8));
    }

    // cursor: the head follows with a little lag; drops are left behind and fade
    const head = trail[0], k = 1 - Math.exp(-dt * 16);
    head.x += (pointer.x - head.x) * k; head.y += (pointer.y - head.y) * k;
    const want = pointer.inside ? 1 : 0;
    head.s += (want - head.s) * (1 - Math.exp(-dt * (want ? 7 : 3.5)));
    const fade = Math.exp(-dt / Math.max(0.05, cfg.hoverTrail));
    for (let i = 1; i < TRAIL; i++) trail[i].s *= fade;
    const R = radiusScene();
    if (head.s > 0.05 && Math.hypot(head.x - dropAt.x, head.y - dropAt.y) > R * 0.6) {
      if (dropAt.x < 1e8) { const t = trail[dropSlot]; t.x = dropAt.x; t.y = dropAt.y; t.s = head.s * 0.4; dropSlot = dropSlot % (TRAIL - 1) + 1; }
      dropAt = { x: head.x, y: head.y };
    }
  }

  const trailFlat = new Float32Array(TRAIL * 3), rampFlat = new Float32Array(24);
  ramp.forEach((c, i) => rampFlat.set(c, i * 3));

  function draw() {
    resize();
    const asp = W / H;
    if (TEST.mouse) { const t = trail[0]; t.x = (TEST.mouse[0] * 2 - 1) * asp; t.y = -(TEST.mouse[1] * 2 - 1); t.s = 1; }
    if (TEST.morph) { from = clampI(cfg.start | 0); to = clampI(TEST.morph[0]); morphT = TEST.morph[1]; }

    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitchA), sx = Math.sin(pitchA);
    // Rx(pitch) * Ry(yaw), column-major
    const rot = new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
    const DIST = 6;
    let u = pts.u;

    // 1: the point cloud into the hidden tone picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    gl.useProgram(pts.p);
    gl.uniformMatrix3fv(u.uRot, false, rot);
    gl.uniform1f(u.uDist, DIST);
    gl.uniform1f(u.uFocal, DIST * cfg.scale * Math.min(1, asp));
    gl.uniform1f(u.uAspect, asp);
    gl.uniform2f(u.uFit, W / (lw * texel), H / (lh * texel));
    gl.uniform1f(u.uMorph, morphT);
    gl.uniform1f(u.uStagger, cfg.morphStagger);
    gl.uniform1f(u.uSwirl, cfg.morphSwirl);
    gl.uniform1f(u.uCover, cover);
    gl.uniform1f(u.uRim, rim);
    gl.uniform1f(u.uContrast, cfg.contrast);
    const l = cfg.light, ll = Math.hypot(l[0], l[1], l[2]) || 1;
    gl.uniform3f(u.uLight, l[0] / ll, l[1] / ll, l[2] / ll);
    gl.bindVertexArray(pairVao(from, to));
    gl.drawArrays(gl.POINTS, 0, COUNT);

    // 1b: fold this frame's tone into the running blend. A single frame is grainy (each texel
    //     shows whichever point happens to be nearest), and that grain is what made the dots flicker.
    gl.bindFramebuffer(gl.FRAMEBUFFER, histFbo);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    gl.useProgram(copy.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(copy.u.uTex, 0);
    gl.uniform2f(copy.u.uSize, lw, lh);
    const still = histFresh || TEST.freeze !== null || TEST.sim !== null || !(cfg.smooth > 0);
    const mixIn = still ? 1 : 1 - Math.exp(-lastDt / cfg.smooth);
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, mixIn);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    histFresh = false;

    // 2: the halftone dots
    u = post.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(post.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hist);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform2f(u.uTexPx, lw * texel, lh * texel);
    gl.uniform1f(u.uPitch, pitch);
    gl.uniform1f(u.uMaxDot, cfg.maxDot);
    gl.uniform1f(u.uMinDot, cfg.minDot);
    gl.uniform1f(u.uGamma, cfg.gamma);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uRadius, radiusScene());
    gl.uniform1f(u.uPush, cfg.hoverPush);
    gl.uniform1f(u.uTint, cfg.hoverTint);
    gl.uniform1f(u.uBgA, transparent ? 0 : 1);
    const a = cfg.angle * Math.PI / 180;
    gl.uniform2f(u.uGridX, Math.cos(a), Math.sin(a));
    trail.forEach((t, i) => { trailFlat[i * 3] = t.x; trailFlat[i * 3 + 1] = t.y; trailFlat[i * 3 + 2] = t.s; });
    gl.uniform3fv(u.uTrail, trailFlat);
    gl.uniform3fv(u.uRamp, rampFlat);
    gl.uniform1i(u.uRampN, ramp.length);
    gl.uniform1i(u.uInvert, invert ? 1 : 0);
    gl.uniform3fv(u.uBg, bg);
    gl.uniform3fv(u.uAccent, accent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let raf = 0, dead = false;
  function frame(ms) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - prevMs) / 1000); prevMs = ms;
    if (!visible) return;
    lastDt = Math.max(dt, 1 / 240);
    if (TEST.freeze !== null) { time = TEST.freeze; yaw = cfg.yaw + cfg.spin * time; }
    else if (TEST.sim !== null) {
      if (time === 0) {
        resize();
        const n = Math.round(TEST.sim * 60), asp = W / H, w = TEST.sweep;
        for (let i = 0; i < n; i++) {
          if (w) { const f = i / Math.max(1, n - 1); pointer.x = ((w[0] + (w[2] - w[0]) * f) * 2 - 1) * asp; pointer.y = -((w[1] + (w[3] - w[1]) * f) * 2 - 1);
                   if (!pointer.seen) { trail[0].x = pointer.x; trail[0].y = pointer.y; pointer.seen = true; } pointer.inside = true; }
          step(1 / 60); time += 1 / 60;
        }
      }
    }
    else { time += dt; resize(); step(dt); }
    draw();
  }
  raf = requestAnimationFrame(frame);
  api.destroy = () => {
    dead = true; cancelAnimationFrame(raf); io.disconnect();
    if (opts.page) { removeEventListener("message", onMessage); removeEventListener("keydown", onKey); }
    const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
  };
  return api;
}

// .dm file: "DMF1", uint32 header length, header JSON { count, config, labels }, then count*12 bytes per model
function parseFile(buf) {
  const head = new DataView(buf);
  if (buf.byteLength < 8 || String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== "DMF1") throw new Error("not a dither-morph file");
  const n = head.getUint32(4, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  const size = info.count * 12;
  return { count: info.count, config: info.config || {},
           models: info.labels.map((label, i) => ({ label, bytes: new Uint8Array(buf, 8 + n + i * size, size) })) };
}

class DitherMorph extends HTMLElement {
  connectedCallback() {
    if (this._started) return;
    this._started = true;
    const go = () => this._load();
    // inline data (the standalone page) may not be parsed yet when the element is first seen
    if (!this.hasAttribute("src") && document.readyState === "loading") addEventListener("DOMContentLoaded", go, { once: true }); else go();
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
      err.textContent = "Could not load the models."; err.style.display = "grid";
      console.error("dither-morph:", e);
      return;
    }
    if (!this.isConnected) return;
    const page = this.hasAttribute("page");                 // the standalone page: address-bar settings, arrow keys, postMessage
    this._api = mount(this, shadow, payload, {
      page, query: page ? new URLSearchParams(location.search) : null,
      attrs: [...this.attributes].map(a => [a.name, a.value])
    });
    if (this._api) this.dispatchEvent(new CustomEvent("ready"));
  }
  show(model) { if (this._api) this._api.show(model); }
  next() { if (this._api) this._api.next(); }
  prev() { if (this._api) this._api.prev(); }
  get labels() { return this._api ? this._api.labels : []; }
  get current() { return this._api ? this._api.current : null; }
}
customElements.define("dither-morph", DitherMorph);
})();
