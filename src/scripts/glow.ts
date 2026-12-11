/*
 * The hero scene, "la lueur": the dark pattern in relief and the glowing symbol of the business cards
 * (supports/sources/front.py, track `glow`), lit in real time.
 *
 * The shapes arrive as signed distance textures, computed from the exact brand outlines by scripts/build_scene.py.
 * The camera looks straight down, as on the card, so each pixel finds its surface directly (no ray marching), then
 * gets the card's lighting: key light with soft shadow, ambient occlusion, paper fibres, the four lights and the
 * emission of the symbol, its halo, a vignette and grain. On top of that, the pointer carries a soft light, and the
 * symbol beats once when the pointer reaches it.
 *
 * Rendering only runs while something moves (intro, pointer, beat) and the hero is on screen; the resolution drops
 * by itself on a slow GPU. Without WebGL 2, mountGlow returns false and the page keeps its still image.
 */
import scene from "../data/scene.json";
import trameUrl from "../assets/scene/trame.png?url";
import symbolUrl from "../assets/scene/symbol.png?url";
import haloUrl from "../assets/scene/halo.png?url";

/** The card's materials, in the order of the shader: pattern, large couple, small couple, pairs, ground. */
const MATERIALS = [
  { albedo: "#1E2C24", spec: 0.6, shininess: 60, emission: 0, fiber: 0.15 },
  { albedo: "#169A38", spec: 0.4, shininess: 60, emission: 1.2, fiber: 0 },
  { albedo: "#6ED957", spec: 0.4, shininess: 60, emission: 1.0, fiber: 0 },
  { albedo: "#223328", spec: 0.6, shininess: 60, emission: 0, fiber: 0.15 },
  { albedo: "#15201A", spec: 0.2, shininess: 20, emission: 0, fiber: 0.4 },
];

/** Intro, in ms from the start of the wordmark's animation (see Hero.astro): the relief emerges, the symbol lights up. */
const INTRO = { relief: [0, 1700], glow: [200, 1400], end: 1900 } as const;

/** The pointer's light: a pale green, close above the tiles, that follows the pointer with a little delay. */
const POINTER = { z: 2.6, strength: 5, colour: "#CFF3D4", follow: 7, fade: 3 };

/** Framing: millimetres of scene across the shorter side of the hero, and where the symbol sits in the frame. */
const FRAME = { across: 62, landscape: [0.68, 0.42], portrait: [0.56, 0.7] } as const;

const VS = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec4 uView;
uniform sampler2D uTrame;
uniform sampler2D uSym;
uniform sampler2D uHalo;
uniform vec4 uDomT;
uniform vec4 uDomS;
uniform vec4 uDomH;
uniform float uRange;
uniform vec2 uZ;
uniform float uKey;
uniform float uGlow;
uniform vec4 uPts[4];
uniform vec4 uCur;
uniform vec3 uCurCol;
uniform vec3 uAlb[5];
uniform float uSpec[5];
uniform float uShin[5];
uniform float uEmi[5];
uniform float uFib[5];
out vec4 o;

const float RB = 0.28;
const float AO_R = 0.6;
const float SHADOW_K = 8.0;
const float GRAIN_N = 6.0;
const vec3 L = vec3(-0.4579, -0.7326, 0.5037);
const vec3 LC = vec3(0.35, 0.38, 0.40);
const vec3 SKY = vec3(0.05, 0.06, 0.055);
const vec3 GROUND = vec3(0.02, 0.025, 0.022);
const vec3 F = vec3(0.6470, 0.5392, 0.5392);
const vec3 FC = vec3(0.03, 0.04, 0.035);
const vec3 PT_COL = vec3(0.0760, 0.6940, 0.1166);
const float PT_RANGE = 10.0;
const float CUR_RANGE = 8.0;

float dec(float v) { return (v - 0.5) * 2.0 * uRange; }
bool inside(vec2 u) { return u.x >= 0. && u.y >= 0. && u.x <= 1. && u.y <= 1.; }

// The card's extrusion: a 2D distance d2 raised to height zhi, top edge rounded with radius RB.
float extr(float d2, float z, float zhi) {
  float zlo = -2. * RB - 0.5;
  float rb = min(RB, (zhi - zlo) * 0.5);
  float mid = (zhi + zlo) * 0.5, hh = (zhi - zlo) * 0.5;
  vec2 w = vec2(d2 + rb, abs(z - mid) - hh + rb);
  return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - rb;
}
vec2 sceneM(vec3 q) {
  float d = q.z, m = 4.;
  vec2 u = (q.xy - uDomT.xy) / uDomT.zw;
  if (inside(u)) {
    vec2 v = texture(uTrame, u).rg;
    float a = extr(dec(v.r), q.z, uZ.x); if (a < d) { d = a; m = 0.; }
    a = extr(dec(v.g), q.z, uZ.x); if (a < d) { d = a; m = 3.; }
  }
  u = (q.xy - uDomS.xy) / uDomS.zw;
  if (inside(u)) {
    vec2 v = texture(uSym, u).rg;
    float a = extr(dec(v.r), q.z, uZ.y); if (a < d) { d = a; m = 1.; }
    a = extr(dec(v.g), q.z, uZ.y); if (a < d) { d = a; m = 2.; }
  }
  return vec2(d, m);
}
float sceneD(vec3 q) { return sceneM(q).x; }

// Seen from above, the surface of a shape is its rounded top: flat, then a quarter circle down to the wall.
float top(float d2, float zhi) {
  if (d2 >= 0.) return -1.;
  float k = max(d2 + RB, 0.);
  return zhi - RB + sqrt(max(RB * RB - k * k, 0.));
}

vec3 calcNormal(vec3 p) {
  const float e = 0.008; const vec2 k = vec2(1., -1.);
  return normalize(k.xyy * sceneD(p + k.xyy * e) + k.yyx * sceneD(p + k.yyx * e) + k.yxy * sceneD(p + k.yxy * e) + k.xxx * sceneD(p + k.xxx * e));
}
float softShadow(vec3 ro, vec3 rd) {
  float res = 1., t = 0.004, ph = 1e10;
  for (int i = 0; i < 40; i++) {
    vec3 q = ro + rd * t;
    if (q.z > uZ.y + 0.02) break;
    float h = sceneD(q);
    if (h < 0.0002) return 0.;
    float y = h * h / (2. * ph), dd = sqrt(max(h * h - y * y, 0.));
    res = min(res, SHADOW_K * dd / max(0.0001, t - y));
    ph = h; t += clamp(h, 0.004, 0.6);
  }
  return clamp(res, 0., 1.);
}
float occl(vec3 p, vec3 n) {
  float s = 0., w = 1.;
  for (int i = 1; i <= 5; i++) {
    float hr = AO_R * float(i) / 5.;
    s += w * (hr - sceneD(p + n * hr));
    w *= 0.7;
  }
  return clamp(1. - 1.6 * s / AO_R, 0., 1.);
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 fibers(vec3 n, vec2 xy, float a) {
  if (a <= 0.) return n;
  float e = 0.01, s = GRAIN_N;
  float b0 = valueNoise(xy * s) + 0.5 * valueNoise(xy * s * 2.7 + 3.1);
  float bx = valueNoise((xy + vec2(e, 0)) * s) + 0.5 * valueNoise((xy + vec2(e, 0)) * s * 2.7 + 3.1);
  float by = valueNoise((xy + vec2(0, e)) * s) + 0.5 * valueNoise((xy + vec2(0, e)) * s * 2.7 + 3.1);
  return normalize(n - a * vec3(bx - b0, by - b0, 0.) / e * 0.01);
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0., 1.); }

void main() {
  vec2 f = gl_FragCoord.xy / uRes;
  vec2 xy = uView.xy + vec2(f.x, 1. - f.y) * uView.zw;

  float z = 0., m = 4.;
  vec2 u = (xy - uDomT.xy) / uDomT.zw;
  if (inside(u)) {
    vec2 v = texture(uTrame, u).rg;
    float a = top(dec(v.r), uZ.x); if (a > z) { z = a; m = 0.; }
    a = top(dec(v.g), uZ.x); if (a > z) { z = a; m = 3.; }
  }
  u = (xy - uDomS.xy) / uDomS.zw;
  if (inside(u)) {
    vec2 v = texture(uSym, u).rg;
    float a = top(dec(v.r), uZ.y); if (a > z) { z = a; m = 1.; }
    a = top(dec(v.g), uZ.y); if (a > z) { z = a; m = 2.; }
  }
  vec3 p = vec3(xy, z);
  int mi = int(m + 0.5);
  vec3 n = mi == 4 ? vec3(0., 0., 1.) : calcNormal(p);
  n = fibers(n, xy, uFib[mi]);
  vec3 alb = uAlb[mi];
  const vec3 V = vec3(0., 0., 1.);
  float ao = occl(p, n);

  vec3 col = vec3(0.);
  if (uKey > 0.) {
    float sh = softShadow(p + n * 0.003, L);
    vec3 H = normalize(L + V);
    col += alb * LC * max(dot(n, L), 0.) * sh;
    col += alb * mix(GROUND, SKY, n.z * 0.5 + 0.5) * ao;
    col += alb * FC * max(dot(n, F), 0.) * (0.5 + 0.5 * ao);
    float spec = pow(max(dot(n, H), 0.), uShin[mi]) * uSpec[mi] * (0.04 + 0.96 * pow(1. - max(dot(H, V), 0.), 5.));
    col += LC * spec * sh;
    col *= uKey;
  }
  if (uGlow > 0.) {
    for (int i = 0; i < 4; i++) {
      vec3 lp = uPts[i].xyz - p; float dl = length(lp); lp /= dl;
      float att = uPts[i].w / (1. + (dl * dl) / (PT_RANGE * PT_RANGE));
      col += alb * PT_COL * max(dot(n, lp), 0.) * att * (0.4 + 0.6 * ao) * uGlow;
    }
    col += alb * uEmi[mi] * uGlow;
  }
  if (uCur.w > 0.) {
    vec3 lp = uCur.xyz - p; float dl = length(lp); lp /= dl;
    float att = uCur.w / (1. + (dl * dl) / (CUR_RANGE * CUR_RANGE)) / (1. + dl * dl * 0.02);
    vec3 H = normalize(lp + V);
    float spec = pow(max(dot(n, H), 0.), uShin[mi]) * uSpec[mi] * (0.04 + 0.96 * pow(1. - max(dot(H, V), 0.), 5.));
    col += (alb * max(dot(n, lp), 0.) * (0.4 + 0.6 * ao) + spec * 0.6) * uCurCol * att;
  }

  vec3 c = pow(aces(col), vec3(1. / 2.2));
  u = (xy - uDomH.xy) / uDomH.zw;
  if (inside(u) && uGlow > 0.) c = 1. - (1. - c) * (1. - clamp(texture(uHalo, u).rgb * uGlow, 0., 1.));
  vec2 r = (f - 0.5) / 0.5;
  c *= 1. - 0.22 * pow(clamp(dot(r, r) / 2., 0., 1.), 1.5);
  c += 0.022 * (hash(gl_FragCoord.xy) + hash(gl_FragCoord.yx + 17.3) - 1.) * 1.2;
  o = vec4(c, 1.);
}`;

const hexLin = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t: number, [t0, t1]: readonly [number, number]) => clamp((t - t0) / (t1 - t0));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export interface GlowOptions {
  /** The element whose pointer moves light the scene (the hero). */
  surface: HTMLElement;
  /** No intro, no pointer light: one still frame. */
  reduced: boolean;
  /** Milliseconds since the start of the intro (in step with the wordmark). */
  clock: (now: number) => number;
  /** Called once, after the first frame is drawn. */
  onReady?: () => void;
  /** Called if the GPU drops the context: the page goes back to its still image. */
  onLost?: () => void;
}

/** Starts the scene in `canvas`. Returns false when WebGL 2 is missing or the shader does not compile. */
export function mountGlow(canvas: HTMLCanvasElement, opts: GlowOptions): boolean {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return false;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const program = gl.createProgram()!;
  try {
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
  } catch (e) {
    console.warn("[glow]", e);
    return false;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    res: U("uRes"),
    view: U("uView"),
    key: U("uKey"),
    glow: U("uGlow"),
    cur: U("uCur"),
  };

  // Constant uniforms: geometry of the scene, the card's materials, the lights of the symbol.
  gl.uniform4fv(U("uDomT"), scene.trame.dom);
  gl.uniform4fv(U("uDomS"), scene.symbol.dom);
  gl.uniform4fv(U("uDomH"), scene.halo.dom);
  gl.uniform1f(U("uRange"), scene.range);
  gl.uniform2f(U("uZ"), scene.heights.trame, scene.heights.symbol);
  gl.uniform3fv(U("uAlb"), MATERIALS.flatMap((m) => hexLin(m.albedo)));
  gl.uniform1fv(U("uSpec"), MATERIALS.map((m) => m.spec));
  gl.uniform1fv(U("uShin"), MATERIALS.map((m) => m.shininess));
  gl.uniform1fv(U("uEmi"), MATERIALS.map((m) => m.emission));
  gl.uniform1fv(U("uFib"), MATERIALS.map((m) => m.fiber));
  gl.uniform4fv(U("uPts"), scene.points.flat());
  gl.uniform3fv(U("uCurCol"), hexLin(POINTER.colour));

  const textures = [
    { url: trameUrl, unit: 0, name: "uTrame" },
    { url: symbolUrl, unit: 1, name: "uSym" },
    { url: haloUrl, unit: 2, name: "uHalo" },
  ];

  // ---------------------------------------------------------------- size and framing
  const [cornerX, cornerY] = scene.corner;
  const [sx0, sy0, sx1, sy1] = scene.symbol.bounds;
  const symbolCentre = [(sx0 + sx1) / 2, (sy0 + sy1) / 2];
  let quality = 1;
  let view = [0, 0, 1, 1];
  let cssW = 1;
  let cssH = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // At most about 2.6 million pixels, then whatever the GPU keeps up with.
    const budget = Math.min(1, Math.sqrt(2.6e6 / (cssW * cssH * dpr * dpr)));
    const scale = dpr * budget * quality;
    canvas.width = Math.max(1, Math.round(cssW * scale));
    canvas.height = Math.max(1, Math.round(cssH * scale));
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.uniform2f(u.res, canvas.width, canvas.height);

    const mm = FRAME.across / Math.min(cssW, cssH);
    const vw = cssW * mm;
    const vh = cssH * mm;
    const k = clamp((cssW / cssH - 0.75) / (1.3 - 0.75));
    const fx = lerp(FRAME.portrait[0], FRAME.landscape[0], k);
    const fy = lerp(FRAME.portrait[1], FRAME.landscape[1], k);
    // The pattern is anchored in the bottom right corner: the frame never goes past it.
    const vx = Math.min(symbolCentre[0] - fx * vw, cornerX - vw);
    const vy = Math.min(symbolCentre[1] - fy * vh, cornerY - vh);
    view = [vx, vy, vw, vh];
    gl!.uniform4fv(u.view, view);
  }

  // ---------------------------------------------------------------- state
  let visible = true;
  let raf = 0;
  let ready = false;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, target: 0, last: 0 };
  let beatAt = -1e9;
  let lastFrame = 0;
  let slow = 0;

  const toWorld = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    return [view[0] + ((clientX - rect.left) / rect.width) * view[2], view[1] + ((clientY - rect.top) / rect.height) * view[3]];
  };

  function request() {
    if (!raf && visible && ready && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function frame(now: number) {
    raf = 0;
    const t = opts.reduced ? Infinity : opts.clock(now);
    const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 1 / 60;
    lastFrame = now;

    // Pointer: the light glides to the pointer and fades in or out.
    const follow = 1 - Math.exp(-POINTER.follow * dt);
    pointer.x += (pointer.tx - pointer.x) * follow;
    pointer.y += (pointer.ty - pointer.y) * follow;
    pointer.on += (pointer.target - pointer.on) * (1 - Math.exp(-POINTER.fade * dt));
    if (Math.abs(pointer.target - pointer.on) < 0.002) pointer.on = pointer.target;

    // The beat: when the pointer reaches the symbol, its light swells once, as the logo beats on hover.
    const sinceBeat = now - beatAt;
    const beat = sinceBeat < 0 ? 0 : Math.exp(-sinceBeat / 240) * clamp(sinceBeat / 90);

    const relief = easeInOut(seg(t, INTRO.relief));
    const glow = easeOut(seg(t, INTRO.glow)) * (1 + 0.55 * beat);
    gl!.uniform1f(u.key, relief);
    gl!.uniform1f(u.glow, glow);
    gl!.uniform4f(u.cur, pointer.x, pointer.y, POINTER.z, POINTER.strength * pointer.on * relief);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    if (!canvas.classList.contains("is-on")) {
      canvas.classList.add("is-on");
      opts.onReady?.();
    }

    const moving =
      t < INTRO.end ||
      pointer.on !== pointer.target ||
      Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y) > 0.01 ||
      sinceBeat < 1600;

    // A slow GPU: fewer pixels (each step keeps 80 %, down to a third of the full resolution).
    if (moving && dt > 0.028) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow > 40 && quality > 0.35) {
      quality *= 0.8;
      slow = 0;
      resize();
    }
    if (moving) request();
    else lastFrame = 0;
  }

  // ---------------------------------------------------------------- events
  if (!opts.reduced) {
    opts.surface.addEventListener("pointermove", (e) => {
      const [x, y] = toWorld(e.clientX, e.clientY);
      if (pointer.target === 0) {
        pointer.x = x;
        pointer.y = y;
      }
      pointer.tx = x;
      pointer.ty = y;
      pointer.target = 1;
      const near = x > sx0 - 1 && x < sx1 + 1 && y > sy0 - 1 && y < sy1 + 1;
      const now = performance.now();
      if (near && now - beatAt > 1600) beatAt = now;
      request();
    });
    opts.surface.addEventListener("pointerleave", () => {
      pointer.target = 0;
      request();
    });
  }

  new ResizeObserver(() => {
    if (!ready) return;
    resize();
    request();
    if (!raf) frame(performance.now());
  }).observe(canvas);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(canvas);

  document.addEventListener("visibilitychange", request);

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    ready = false;
    canvas.classList.remove("is-on");
    opts.onLost?.();
  });

  // ---------------------------------------------------------------- textures, then the first frame
  Promise.all(textures.map((t) => loadImage(t.url)))
    .then((images) => {
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      images.forEach((img, i) => {
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + textures[i].unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(U(textures[i].name), textures[i].unit);
      });
      ready = true;
      resize();
      frame(performance.now());
    })
    .catch((e) => {
      console.warn("[glow]", e);
      opts.onLost?.();
    });

  return true;
}
