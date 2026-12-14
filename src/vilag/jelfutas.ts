// The opening's picture, "Jelfutás", ported from the earlier site engine (Obmore/benjamin_portfolio_public, src/vilag/jelfutas.ts; owner-approved for this page 2026-12-14):
// one signal of gold dust runs across the first screen, from raw and noisy through a clean line into the outline of an instrument's front panel (jelfutas-alak.ts).
// The H1, the subline and the buttons are static HTML; this is only the picture above them. It is flat (face-on, no camera), so it draws in its own "stage": x runs 0..aspect and
// y 0..1 (down) over the part of the canvas the scene is framed into (motor.ts frames it into the band above the headline).
//
// While the visitor scrolls past the opening the stage zooms toward the instrument and fades. Every particle is computed in the vertex shader from gl_VertexID and an integer hash
// (no buffers, no randomness: the same picture on every run); colours come in as the page's tokens; with a still world (reduced motion, "Mozgás: ki") the time is 0 and nothing moves.
//
// Honesty: the clean line here is a drawn waveform (jel-alak.ts), not a measurement, and the outline is a drawing of an instrument, not of any one instrument.
import { programAsync, progU, rajzol, texR32F, type Prog } from './gl.ts'
import { korl, sm, type Keretezes } from './matek.ts'
import type { Szinek } from './szinek.ts'
import { ALAKOK, KERET_ARANY, type Alak } from './jelfutas-alak.ts'

export { KERET_ARANY }

/** The picture's layout in stage units (x 0..aspect, y 0..1 down). */
export interface JelfutasElrendezes {
  /** The signal runs from x0 (a little left of the screen) to x1 (the page outline's door). */
  x0: number
  x1: number
  /** The signal's mid height and its half height (the real series' extremes map to yAlap -/+ amp). */
  yAlap: number
  amp: number
  /** The page outline's box. */
  kx: number
  ky: number
  kw: number
  kh: number
  /** The spread of the raw noise at the signal's start. */
  szoras: number
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t

/** The layout for a stage of this aspect: a wide stage puts the instrument at the right with the signal running into it; a narrow one makes both smaller. */
export function jelfutasElrendezes(asp: number): JelfutasElrendezes {
  const t = sm(0.8, 1.25, asp)
  const kw = mix(0.44 * asp, Math.min(0.23 * asp, 0.46), t)
  const kh = kw * KERET_ARANY
  const jobb = mix(0.05, 0.085, t) * asp
  const kx = asp - jobb - kw
  const yAlap = mix(0.27, 0.31, t)
  return {
    x0: -0.03 * asp,
    x1: kx + 0.004,
    yAlap,
    amp: mix(0.075, 0.115, t),
    kx,
    ky: yAlap - kh / 2,
    kw,
    kh,
    szoras: mix(0.06, 0.1, t),
  }
}

/** The stage's camera while the visitor scrolls past the opening (p: 0 at the top .. JELFUTAS_VEGE gone). Pure. */
export interface JelfutasKamera {
  /** This picture's weight (1 at the top of the page, 0 once the ribbon has taken over). */
  suly: number
  /** The first scene's weight factor (0 at the top of the page: the ribbon does not draw there). */
  szalag: number
  /** The stage zooms by this much about the page outline's centre, which meanwhile moves toward the middle of the screen by `eltol`. */
  zoom: number
  eltol: number
}

export const JELFUTAS_ZOOM = 2.4
export const JELFUTAS_VEGE = 0.095

export function jelfutasKamera(p: number): JelfutasKamera {
  const a = sm(0, 0.085, p)
  return { suly: 1 - sm(0.05, JELFUTAS_VEGE, p), szalag: sm(0.045, 0.1, p), zoom: 1 + (JELFUTAS_ZOOM - 1) * a, eltol: a }
}

/** A rounded rectangle's outline length (a mosaic counts by area). */
const hossz = (a: Alak): number => (a[5] === 1 ? 9 * (a[2] + a[3]) : 2 * (a[2] - 2 * a[4]) + 2 * (a[3] - 2 * a[4]) + 2 * Math.PI * a[4])

/** The GLSL constants of the page outline: the shapes, where each one's share of the particles starts and how long it is. */
function alakKonstansok(): string {
  const n = ALAKOK.length
  let kezdet = 0
  const starts: number[] = []
  const lens: number[] = []
  for (const a of ALAKOK) {
    starts.push(kezdet)
    const l = hossz(a)
    lens.push(l)
    kezdet += l
  }
  const f = (x: number): string => x.toFixed(5)
  return [
    `const int NA = ${n};`,
    `const float ATOT = ${f(kezdet)};`,
    `const vec4 RC[${n}] = vec4[${n}](${ALAKOK.map((a) => `vec4(${f(a[0])},${f(a[1])},${f(a[2])},${f(a[3])})`).join(',')});`,
    `const vec3 RP[${n}] = vec3[${n}](${ALAKOK.map((a) => `vec3(${f(a[4])},${a[5]}.0,${f(a[6])})`).join(',')});`,
    `const float RS[${n}] = float[${n}](${starts.map(f).join(',')});`,
    `const float RL[${n}] = float[${n}](${lens.map(f).join(',')});`,
  ].join('\n')
}

const KOZOS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h1(uint v){ return float(pcg(v)) * (1.0 / 4294967295.0); }
`

const VS = `${KOZOS}
${alakKonstansok()}
uniform sampler2D u_ser;   // R32F, N x 1: the true series, index 0 = oldest minute
uniform vec4 u_a;          // time s, N-1, series min, series max
uniform vec4 u_s;          // the signal: x0, x1, mid height, half height (stage units)
uniform vec4 u_f;          // the page outline's box: x, y, width, height
uniform vec4 u_c;          // camera: zoom, focus x, focus y, the move toward the middle of the screen (0..1)
uniform vec4 u_d;          // the probe in stage units: x, y, strength 0..1, radius
uniform vec4 u_e;          // mode, the line's offset (stage units), max sprite px, sprite scale (height px / 900)
uniform vec4 u_g;          // density compensation, the raw spread (stage units), aspect, the entrance 0..1
uniform vec4 u_kr;         // the framing: sx, sy, tx, ty
uniform vec3 u_pen, u_hot;
out vec3 v_col; out float v_bl;

float serie(float u){      // the true value at u (0 oldest .. 1 newest), 0..1 between the series' extremes
  float f = clamp(u, 0.0, 1.0) * u_a.y; int i0 = int(floor(f)); float fr = f - float(i0); int i1 = min(i0 + 1, int(u_a.y));
  float v = mix(texelFetch(u_ser, ivec2(i0, 0), 0).r, texelFetch(u_ser, ivec2(i1, 0), 0).r, fr);
  return clamp((v - u_a.z) / max(u_a.w - u_a.z, 1e-3), 0.0, 1.0);
}
float yAt(float u){        // the line's height; its last stretch settles to the page outline's door (a geometry, not a value)
  float y = u_s.z - (serie(u) - 0.5) * 2.0 * u_s.w;
  return mix(y, u_s.z, smoothstep(0.9, 1.0, u));
}
float sigma(float u){      // the spread: wide where the signal is raw, thin where it is clean
  return 0.012 + 0.9 * u_g.y * (1.0 - smoothstep(0.03, 0.7, u));
}
vec2 rr(vec4 R, float r, float s){   // a point on a rounded rectangle's outline, s in 0..1 along it
  float a = R.z - 2.0 * r, b = R.w - 2.0 * r, q = 1.5707963 * r;
  s = fract(s) * (2.0 * a + 2.0 * b + 4.0 * q);
  if (s < a) return vec2(R.x + r + s, R.y);
  s -= a; if (s < q) { float t = s / max(r, 1e-5); return vec2(R.x + R.z - r + r * sin(t), R.y + r - r * cos(t)); }
  s -= q; if (s < b) return vec2(R.x + R.z, R.y + r + s);
  s -= b; if (s < q) { float t = s / max(r, 1e-5); return vec2(R.x + R.z - r + r * cos(t), R.y + R.w - r + r * sin(t)); }
  s -= q; if (s < a) return vec2(R.x + R.z - r - s, R.y + R.w);
  s -= a; if (s < q) { float t = s / max(r, 1e-5); return vec2(R.x + r - r * sin(t), R.y + R.w - r + r * cos(t)); }
  s -= q; if (s < b) return vec2(R.x, R.y + R.w - r - s);
  s -= b; float t = s / max(r, 1e-5); return vec2(R.x + r - r * cos(t), R.y + r - r * sin(t));
}

void main(){
  uint id = uint(gl_VertexID);
  int md = int(u_e.x + 0.5);   // 0 the signal's dust, 1 the page outline, 2 the line, 3 big soft discs, 4 fine specks
  vec2 P = vec2(0.0); vec3 col = vec3(0.0); float size = 2.0; float fade = 1.0; float bl = 0.0; float push = 0.0;
  if (md == 0) {
    float rate = 0.016;
    float u = pow(fract(h1(id * 9u + 1u) + u_a.x * rate), 1.3);   // a little denser where the signal is raw
    float g = (h1(id * 9u + 2u) + h1(id * 9u + 3u) + h1(id * 9u + 4u) - 1.5) * 2.0;
    float sg = sigma(u);
    float raw = 1.0 - smoothstep(0.1, 0.6, u);
    float speck = step(h1(id * 9u + 5u), 0.2 * raw);
    float dy = mix(g * sg, (h1(id * 9u + 6u) - 0.5) * 2.0 * (u_s.w + sg), speck);
    float dx = (h1(id * 9u + 7u) - 0.5) * 0.05 * raw;
    P = vec2(mix(u_s.x, u_s.y, u) + dx, yAt(u) + dy);
    float clean = smoothstep(0.36, 0.74, u);
    col = mix(u_pen * 0.85, mix(u_pen, u_hot, 0.5), clean) * (0.8 + 1.5 * clean) * (1.0 - 0.4 * speck);
    fade = smoothstep(0.0, 0.035, u) * (1.0 - smoothstep(0.965, 1.0, u));
    size = (1.7 + 1.7 * h1(id * 9u + 8u)) * (1.0 + 0.35 * clean);
    push = 1.0;
  } else if (md == 1) {
    float hh = h1(id * 11u + 1u) * ATOT;
    int ri = 0;
    for (int i = 0; i < NA; i++) { if (hh >= RS[i]) ri = i; }
    vec2 loc; float tw = h1(id * 11u + 5u);
    if (RP[ri].y > 0.5) {   // the mosaic: a grid of cells, some lit
      vec4 R = RC[ri];
      float cols = 7.0, rows = 5.0;
      float c = floor(h1(id * 11u + 2u) * cols * rows);
      float on = step(0.4, h1(uint(c) * 13u + 77u));
      float cx = mod(c, cols), cy = floor(c / cols);
      loc = vec2(R.x + (cx + 0.5 + (h1(id * 11u + 3u) - 0.5) * 0.7) * R.z / cols, R.y + (cy + 0.5 + (h1(id * 11u + 4u) - 0.5) * 0.7) * R.w / rows);
      fade = on * (0.55 + 0.9 * h1(uint(c) * 13u + 79u));
    } else {
      loc = rr(RC[ri], RP[ri].x, h1(id * 11u + 2u));
      fade = RP[ri].z;
    }
    P = vec2(u_f.x + loc.x * u_f.z, u_f.y + loc.y * u_f.z);
    fade *= 0.7 + 0.3 * sin(u_a.x * (0.9 + 1.6 * tw) + tw * 40.0);
    col = mix(u_pen, u_hot, 0.35) * 1.7;
    size = 2.0 + 1.4 * h1(id * 11u + 6u);
  } else if (md == 2) {   // the clean line itself: the polyline through the true samples, drawn as hairlines side by side
    float u = float(gl_VertexID) / max(u_a.y, 1.0);
    P = vec2(mix(u_s.x, u_s.y, u), yAt(u) + u_e.y);
    float clean = smoothstep(0.42, 0.78, u);
    col = mix(u_hot, vec3(1.0), 0.35) * 2.2 * clean;
    fade = 1.0 - smoothstep(0.99, 1.0, u);
  } else if (md == 3) {   // big soft discs: out-of-focus light in the band
    float t = u_a.x * 0.0075;   // a quarter of 0.03: the soft discs keep drifting, slower, at rest
    P = vec2(h1(id * 5u + 1u) * u_g.z + 0.02 * sin(t + h1(id * 5u + 2u) * 6.28), h1(id * 5u + 3u) * 0.62 + 0.015 * cos(t * 1.3 + h1(id * 5u + 4u) * 6.28));
    col = u_pen * (0.011 + 0.02 * h1(id * 5u + 5u));
    size = 40.0 + 80.0 * h1(id * 5u + 6u);
    bl = 1.0;
  } else {   // fine specks over the whole screen, very dim (the screen is never flat black)
    float t = u_a.x * 0.0025;   // a quarter of 0.01: the fine specks stay alive, slower
    P = vec2(h1(id * 3u + 1u) * u_g.z + 0.01 * sin(t + h1(id * 3u + 2u) * 6.28), h1(id * 3u + 3u) + 0.01 * cos(t + h1(id * 3u + 4u) * 6.28));
    col = u_pen * 0.28 * (0.4 + 0.6 * h1(id * 3u + 5u)) * (0.6 + 0.4 * sin(u_a.x * 0.2 + h1(id * 3u + 6u) * 40.0));
    size = 1.0 + 1.2 * h1(id * 3u + 7u);
    push = 1.0;
  }
  // the camera: zoom about the page outline's centre, which moves toward the middle of the screen
  vec2 F = u_c.yz;
  vec2 mid = vec2(0.5 * u_g.z, 0.42);
  P = (P - F) * u_c.x + F + (mid - F) * u_c.w;
  // the probe: the dust near the pointer lights up and gives way a little
  float lit = 0.0;
  if (u_d.z > 0.0) {
    vec2 dq = P - u_d.xy;
    float dd = length(dq);
    lit = exp(-dd * dd / (2.0 * u_d.w * u_d.w)) * u_d.z;
    P += (dq / max(dd, 1e-4)) * lit * 0.012 * push;
  }
  vec2 nd = vec2(P.x / u_g.z * 2.0 - 1.0, 1.0 - 2.0 * P.y);
  gl_Position = vec4(u_kr.x * nd.x + u_kr.z, u_kr.y * nd.y + u_kr.w, 0.0, 1.0);
  gl_PointSize = clamp(size * u_e.w * (1.0 + 0.6 * lit) * (md == 3 ? 1.0 : u_c.x * 0.5 + 0.5), 1.0, u_e.z);
  v_col = col * fade * u_g.x * (1.0 + 2.4 * lit) * u_g.w;
  v_bl = bl;
}`

const FS_PONT = `${KOZOS}
in vec3 v_col; in float v_bl; out vec4 o;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length(q);
  float disc = pow(max(1.0 - r * r, 0.0), 2.0);
  float bok = (1.0 - smoothstep(0.82, 1.0, r)) * (0.6 + 0.4 * smoothstep(0.35, 0.92, r));
  o = vec4(v_col * mix(disc, bok, v_bl), 1.0);
}`

const FS_VONAL = `#version 300 es
precision highp float;
in vec3 v_col; in float v_bl; out vec4 o;
void main(){ o = vec4(v_col, 1.0); }`

const EGYENRUHA = ['u_ser', 'u_a', 'u_s', 'u_f', 'u_c', 'u_d', 'u_e', 'u_g', 'u_kr', 'u_pen', 'u_hot'] as const
type Egyenruha = (typeof EGYENRUHA)[number]

/** The modes of the program (`u_e.x`). */
const MOD = { por: 0, keret: 1, vonal: 2, nagy: 3, finom: 4 } as const

/** What one frame of the picture needs. */
export interface JelfutasKocka {
  gl: WebGL2RenderingContext
  /** The canvas in device pixels, and where the picture goes on it (the camera director's framing) with the aspect of the viewport it is drawn for. */
  w: number
  h: number
  keret: Keretezes
  asp: number
  /** Seconds of idle animation (0 and frozen under reduced motion). */
  t: number
  /** The camera for this place on the route (`jelfutasKamera`) and the weight the engine gives the picture (the entrance included). */
  kamera: JelfutasKamera
  gain: number
  /** The probe: the pointer in the stage's units and how strongly it lights the dust (0 when there is no mouse on the picture). */
  szonda: { x: number; y: number; er: number }
  szinek: Szinek
  /** Particles to draw (the tier's budget) and the count the brightness is calibrated for. */
  db: number
  dbRef: number
  maxPont: number
  /** 0..1: how far the entrance has come. */
  giris: number
}

export class Jelfutas {
  private readonly gl: WebGL2RenderingContext
  private readonly pont: Prog<Egyenruha>
  private readonly vonal: Prog<Egyenruha>
  private readonly tex: WebGLTexture
  private readonly vao: WebGLVertexArrayObject
  private readonly n: number
  private readonly min: number
  private readonly max: number

  private constructor(gl: WebGL2RenderingContext, ertekek: readonly number[], p: { pont: WebGLProgram; vonal: WebGLProgram }) {
    this.gl = gl
    this.n = ertekek.length
    this.min = Math.min(...ertekek)
    this.max = Math.max(...ertekek)
    this.pont = progU(gl, p.pont, EGYENRUHA)
    this.vonal = progU(gl, p.vonal, EGYENRUHA)
    this.tex = texR32F(gl, ertekek.length, 1, Float32Array.from(ertekek))
    this.vao = gl.createVertexArray()
  }

  /** Compiles the two programs (points, the line) in parallel and uploads the series. */
  static async keszit(gl: WebGL2RenderingContext, ertekek: readonly number[]): Promise<Jelfutas> {
    const [pont, vonal] = await Promise.all([programAsync(gl, VS, FS_PONT), programAsync(gl, VS, FS_VONAL)])
    return new Jelfutas(gl, ertekek, { pont: pont.prog, vonal: vonal.prog })
  }

  /** Draws the picture, ADDING its light (the engine has cleared the target; the weight is `k.gain`). */
  rajz(k: JelfutasKocka): void {
    const gl = this.gl
    const e = jelfutasElrendezes(k.asp)
    const kr = k.keret
    const hpx = k.h * kr.sy // the framed viewport's height in device pixels
    const s = hpx / 900
    const nS = Math.round(Math.min(k.db, 150000) * 0.5)
    const nK = Math.round(Math.min(k.db, 150000) * 0.16)
    const kam = k.kamera
    const be = (u: Record<Egyenruha, WebGLUniformLocation | null>, mod: number, vo = 0): void => {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.tex)
      gl.uniform1i(u.u_ser, 0)
      gl.uniform4f(u.u_a, k.t, this.n - 1, this.min, this.max)
      gl.uniform4f(u.u_s, e.x0, e.x1, e.yAlap, e.amp)
      gl.uniform4f(u.u_f, e.kx, e.ky, e.kw, e.kh)
      gl.uniform4f(u.u_c, kam.zoom, e.kx + e.kw / 2, e.ky + e.kh / 2, kam.eltol)
      gl.uniform4f(u.u_d, k.szonda.x, k.szonda.y, k.szonda.er, 0.15)
      gl.uniform4f(u.u_e, mod, vo, Math.min(k.maxPont, 0.14 * hpx), s)
      gl.uniform4f(u.u_g, k.dbRef / Math.max(k.db, 1000), e.szoras, k.asp, k.giris)
      gl.uniform4f(u.u_kr, kr.sx, kr.sy, kr.tx, kr.ty)
      gl.uniform3f(u.u_pen, k.szinek.toll[0], k.szinek.toll[1], k.szinek.toll[2])
      gl.uniform3f(u.u_hot, k.szinek.forro[0], k.szinek.forro[1], k.szinek.forro[2])
    }
    gl.bindVertexArray(this.vao)
    gl.enable(gl.BLEND)
    gl.blendColor(k.gain, k.gain, k.gain, 1)
    gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE) // additive, weighted: the engine clears once and every picture adds its own light
    const pont = (mod: number, db: number): void => rajzol(gl, this.pont, gl.POINTS, 0, db, (u) => be(u, mod))
    // the big soft discs are bokeh in the night; as ink on paper they would read as stains, so a light theme keeps them as a faint trace
    gl.blendColor(k.gain * (1 - 0.65 * k.szinek.suly), k.gain * (1 - 0.65 * k.szinek.suly), k.gain * (1 - 0.65 * k.szinek.suly), 1)
    pont(MOD.nagy, k.asp < 0.9 ? 16 : 36)
    gl.blendColor(k.gain, k.gain, k.gain, 1)
    pont(MOD.finom, Math.round(nS * 0.06))
    pont(MOD.por, nS)
    pont(MOD.keret, nK)
    for (const vo of [-0.8 / 900, 0, 0.8 / 900]) rajzol(gl, this.vonal, gl.LINE_STRIP, 0, this.n, (u) => be(u, MOD.vonal, vo))
    gl.disable(gl.BLEND)
  }

  dispose(): void {
    const gl = this.gl
    gl.deleteTexture(this.tex)
    gl.deleteVertexArray(this.vao)
    gl.deleteProgram(this.pont.prog)
    gl.deleteProgram(this.vonal.prog)
  }
}

/** The probe's stage position for a pointer position in the picture's own normalised device coordinates (the scene's framed viewport: -1..1, y up). */
export function szondaSzinpad(ndx: number, ndy: number, asp: number): { x: number; y: number } {
  return { x: (korl(ndx, -1, 1) * 0.5 + 0.5) * asp, y: 0.5 - korl(ndy, -1, 1) * 0.5 }
}
