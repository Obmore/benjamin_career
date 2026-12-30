// The moving dust and data dots: one WebGL2 program that draws white points over the page's own blue. Every place is computed in the vertex shader.
import { TILTOTT_MAX, UT_PONT, type Elrendezes } from './elrendezes.ts'
import { ADAT_SEBESSEG, adatPontok, POR_SEBESSEG, porDb, porSzemek, SZEM, TAV } from './por.ts'

// The dust formula is the same as in allokep.ts, change both together.
const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a;
layout(location = 1) in vec2 b;
uniform vec2 u_ut[${UT_PONT}];
uniform vec4 u_tiltott[${TILTOTT_MAX}];
uniform vec2 u_meret;   // the canvas in CSS px
uniform vec3 u_eger;    // the pointer in CSS px and its strength 0..1
uniform vec3 u_hullam;  // a decision sends one ring through the dust: its centre and its age in seconds (negative: none)
uniform float u_ido, u_dpr, u_vastag, u_fatyol;
uniform bool u_adat;
out float v_ero;
out float v_sugar;
void main() {
  vec2 p;
  float ero = b.y;
  if (u_adat) {
    p = mix(a.xy, a.zw, fract(u_ido * ${ADAT_SEBESSEG.toFixed(3)}));
  } else {
    float t = pow(fract(a.x + u_ido * ${POR_SEBESSEG.toFixed(4)}), 0.92);
    float s = t * ${(UT_PONT - 1).toFixed(1)};
    int k = min(int(s), ${UT_PONT - 2});
    float w = u_vastag * (8.0 + 74.0 * pow(1.0 - t, 1.15));
    float co = cos(t * 9.0), si = sin(t * 9.0);
    p = mix(u_ut[k], u_ut[k + 1], s - float(k)) + vec2(a.y * co - a.z * si, a.y * si + a.z * co) * w * vec2(1.25, 0.62);
    vec2 d = p - u_eger.xy;
    p += normalize(d + 1e-3) * 26.0 * u_eger.z * exp(-dot(d, d) / 9000.0);
    if (u_hullam.z >= 0.0) {
      vec2 h = p - u_hullam.xy;
      float r = u_hullam.z * 620.0;
      float gyuru = exp(-pow((length(h) - r) / 58.0, 2.0)) * exp(-r / 1100.0);
      p += normalize(h + 1e-3) * 44.0 * gyuru;
      ero = min(1.0, ero + 0.6 * gyuru);
    }
    ero *= smoothstep(0.0, 0.02, t) * (1.0 - smoothstep(0.985, 1.0, t)) * smoothstep(0.0, 40.0, p.y);
    for (int i = 0; i < ${TILTOTT_MAX}; i++) {
      vec4 r = u_tiltott[i];
      ero *= smoothstep(${TAV[0].toFixed(1)}, ${TAV[1].toFixed(1)}, length(max(max(r.xy - p, p - r.zw), 0.0) * vec2(0.5, 1.0)));
    }
  }
  gl_Position = vec4(p.x / u_meret.x * 2.0 - 1.0, 1.0 - p.y / u_meret.y * 2.0, 0.0, 1.0);
  v_sugar = b.x * u_dpr;
  gl_PointSize = 2.0 * v_sugar + 1.0;
  v_ero = ero * u_fatyol;
}`

const FS = `#version 300 es
precision mediump float;
in float v_ero;
in float v_sugar;
out vec4 szin;
void main() {
  float r = length(gl_PointCoord - 0.5) * (2.0 * v_sugar + 1.0);
  szin = vec4(v_ero * (1.0 - smoothstep(v_sugar - 0.5, v_sugar + 0.5, r)));
}`

export interface Folyam {
  /** New sizes or places. `attunik`: a decision moved the lines, so the old ones fade into the new ones. */
  meret(e: Elrendezes, dpr: number, attunik: boolean): void
  rajz(ido: number, eger: readonly [number, number, number]): void
  /** One ring through the dust from this place, starting at `ido`. */
  hullam(x: number, y: number, ido: number): void
  /** Half the dust, for a device that cannot keep up. */
  felez(): void
}

/** How long the lines take to change after a decision (seconds). */
const ATTUNES = 0.4

/** Drawing on the processor instead of a graphics card. Browsers do not always count this as a performance caveat, so the name is checked too. */
const SZOFTVERES = /swiftshader|llvmpipe|softpipe|basic render|warp/i

/** `lassuIs` lets a software renderer in (the tests need it); without it such a machine gets the still picture. */
export function folyamKeszit(vaszon: HTMLCanvasElement, lassuIs: boolean): Folyam | null {
  const gl = vaszon.getContext('webgl2', { alpha: true, antialias: false, depth: false, failIfMajorPerformanceCaveat: !lassuIs })
  if (!gl) return null
  const nev = gl.getExtension('WEBGL_debug_renderer_info')
  if (!lassuIs && SZOFTVERES.test(String(gl.getParameter(nev ? nev.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }
  const prog = gl.createProgram()
  for (const [tipus, forras] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const s = gl.createShader(tipus)
    if (!s) return null
    gl.shaderSource(s, forras)
    gl.compileShader(s)
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.enable(gl.BLEND)
  const u = (nev: string): WebGLUniformLocation | null => gl.getUniformLocation(prog, nev)
  const hely = { ido: u('u_ido'), eger: u('u_eger'), hullam: u('u_hullam'), adat: u('u_adat'), ut: u('u_ut'), tiltott: u('u_tiltott'), meret: u('u_meret'), dpr: u('u_dpr'), vastag: u('u_vastag'), fatyol: u('u_fatyol') }

  const reteg = (): { vao: WebGLVertexArrayObject; tar: WebGLBuffer; db: number } => {
    const vao = gl.createVertexArray()
    const tar = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, tar)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, SZEM * 4, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, SZEM * 4, 16)
    return { vao, tar, db: 0 }
  }
  const por = reteg()
  let adat = reteg()
  /** The lines before the last decision, while they fade. */
  let regi = reteg()
  const tolt = (r: typeof por, adatok: Float32Array): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, r.tar)
    gl.bufferData(gl.ARRAY_BUFFER, adatok, gl.STATIC_DRAW)
    r.db = adatok.length / SZEM
  }
  let resz = 1
  let porMost = 0
  /** Whether a fade was asked for, and when it started (undefined: at the next frame). */
  let attunes = false
  let kezdet: number | undefined
  let gyuru: readonly [number, number, number] | null = null

  return {
    meret(e, dpr, attunik) {
      const [sz, m] = [Math.round(e.w * dpr), Math.round(e.h * dpr)]
      // Setting the size, even to the same number, throws the whole picture away.
      if (vaszon.width !== sz || vaszon.height !== m) Object.assign(vaszon, { width: sz, height: m })
      gl.viewport(0, 0, vaszon.width, vaszon.height)
      gl.uniform2f(hely.meret, e.w, e.h)
      gl.uniform1f(hely.dpr, dpr)
      gl.uniform1f(hely.vastag, e.keskeny ? 0.42 : 1)
      gl.uniform2fv(hely.ut, e.ut.flat())
      // an unused slot is a box far away
      gl.uniform4fv(hely.tiltott, Array.from({ length: TILTOTT_MAX }, (_, i) => e.tiltott[i] ?? [-1e5, -1e5, -1e5, -1e5]).flat())
      if (porMost !== porDb(e)) {
        porMost = porDb(e)
        tolt(por, porSzemek(porMost))
      }
      if (attunik) {
        ;[adat, regi] = [regi, adat]
        kezdet = undefined
      }
      attunes = attunik
      tolt(adat, adatPontok(e))
    },
    rajz(ido, eger) {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(hely.ido, ido)
      const kor = gyuru ? ido - gyuru[2] : -1
      gl.uniform3f(hely.hullam, gyuru?.[0] ?? 0, gyuru?.[1] ?? 0, kor < 4 ? kor : -1)
      gl.uniform3f(hely.eger, ...(eger as [number, number, number]))
      const retegek: [typeof por, number, number, number][] = [[por, 0, Math.round(por.db * resz), 1]]
      if (attunes) {
        kezdet ??= ido
        const t = Math.min(1, (ido - kezdet) / ATTUNES)
        retegek.push([regi, 1, regi.db, 1 - t], [adat, 1, adat.db, t])
        attunes = t < 1
      } else retegek.push([adat, 1, adat.db, 1])
      for (const [r, a, db, ero] of retegek) {
        gl.uniform1i(hely.adat, a)
        gl.uniform1f(hely.fatyol, ero)
        // The two halves of a fade add up: a line that stays keeps its full light.
        gl.blendFunc(gl.ONE, ero < 1 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
        gl.bindVertexArray(r.vao)
        gl.drawArrays(gl.POINTS, 0, db)
      }
    },
    hullam(x, y, ido) {
      gyuru = [x, y, ido]
    },
    felez() {
      resz /= 2
    },
  }
}
