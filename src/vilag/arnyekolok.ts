// GLSL ES 3.00 sources of the post stack, ported unchanged from the earlier site engine (Obmore/benjamin_portfolio_public, src/vilag/arnyekolok.ts).
// Colours arrive as linear uniforms read from the CSS tokens; nothing here is a colour literal.
const KOZOS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h1(uint v){ return float(pcg(v)) * (1.0 / 4294967295.0); }
vec3 srgb2lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 lin2srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// Ink mode (a light theme): the composite prints the night picture as ink on paper, in sRGB: t = saturate(1.1) of hue-rotate(180deg) of (1 - s), then paper x t. The hue turn and the saturation are the
// CSS filter matrices (a half turn applied twice is the identity, a saturation s applied then 1/s likewise), so a colour that must come out as itself is drawn as its inverse (festek).
const mat3 INK_HUE = transpose(mat3(-0.574, 1.430, 0.144, 0.426, 0.430, 0.144, 0.426, 1.430, -0.856));
const mat3 INK_SAT = transpose(mat3(1.0787, -0.0715, -0.0072, -0.0213, 1.0285, -0.0072, -0.0213, -0.0715, 1.0928));
const mat3 INK_SATI = transpose(mat3(0.9285, 0.0650, 0.0065, 0.0194, 0.9741, 0.0065, 0.0194, 0.0650, 0.9156));
// festek(c): the sRGB value the composite must see for the paper to show the colour c (sRGB, 0..1) as printed: 1 - hue turn of the un-saturated colour (clamped: a colour ink cannot show comes out as the nearest one)
vec3 festek(vec3 c){ return clamp(vec3(1.0) - INK_HUE * (INK_SATI * c), 0.0, 1.0); }
`

export const FULL_VS = `#version 300 es
out vec2 v_uv;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v_uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`

export const BRIGHT_FS = `${KOZOS}
in vec2 v_uv; uniform sampler2D u_src; uniform float u_thr; out vec4 o;
void main(){ vec3 c = texture(u_src, v_uv).rgb; float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(u_thr, u_thr + 0.45, l), 1.0); }`

export const BLUR_FS = `${KOZOS}
in vec2 v_uv; uniform sampler2D u_src; uniform vec2 u_dir; out vec4 o;
void main(){
  vec3 s = texture(u_src, v_uv).rgb * 0.227027;
  s += (texture(u_src, v_uv + u_dir * 1.3846154).rgb + texture(u_src, v_uv - u_dir * 1.3846154).rgb) * 0.3162162;
  s += (texture(u_src, v_uv + u_dir * 3.2307692).rgb + texture(u_src, v_uv - u_dir * 3.2307692).rgb) * 0.0702703;
  o = vec4(s, 1.0);
}`

export const COMP_FS = `${KOZOS}
in vec2 v_uv; uniform sampler2D u_scene, u_b0, u_b1, u_b2, u_sh; uniform vec4 u_p; uniform vec4 u_q; uniform vec4 u_gl; uniform vec3 u_gc; uniform vec4 u_g2; uniform vec3 u_g2c; uniform vec2 u_res; uniform vec3 u_bg, u_w; uniform vec4 u_ink; uniform vec4 u_th; uniform float u_thk; out vec4 o;
// u_p: bloom strength, grain amount, colour fringe, frame seed (0 while the world is still); u_q: light shaft strength, vignette strength, exposure, 0;
// u_w: the weights of the three bloom levels (the light tier sets the last to 0); u_gl: backdrop glow strength, centre uv, radius; u_gc: its colour (a token);
// u_g2: the picture's light on the floor: strength, centre uv, half height (a flat ellipse, three times as wide); u_g2c: its colour (the picture's own mean colour, from the data);
// u_ink: the paper of the light theme (linear light) and how far the picture is ink on it (0 night as drawn, 1 ink on the paper; the scene was drawn on black then, and u_bg is black)
// u_th: a box in uv (left, bottom, right, top) where an ink-mode picture thins by u_thk (the opening's text stands there);
// Ink: the night picture's sRGB value s turned the way a printer would: dark where the light was bright, the pen's own hue kept (invert, then a half turn of hue, then a little more
// saturation: neutral greys just invert, a bright gold becomes a deep brown-orange), multiplied onto the paper. Black (no light) is the paper itself; full light is the darkest ink.
vec3 shoulder(vec3 x){ vec3 t = max(x - 0.7, 0.0); return min(x, vec3(0.7)) + 0.3 * (1.0 - exp(-t / 0.3)); }
void main(){
  vec2 d = v_uv - 0.5;
  float ca = u_p.z * dot(d, d);
  vec3 col = vec3(texture(u_scene, v_uv + d * ca).r, texture(u_scene, v_uv).g, texture(u_scene, v_uv - d * ca).b);
  vec3 bl = texture(u_b0, v_uv).rgb * u_w.x + texture(u_b1, v_uv).rgb * u_w.y + texture(u_b2, v_uv).rgb * u_w.z;
  col += bl * u_p.x;
  col += texture(u_sh, v_uv).rgb * u_q.x;
  vec2 gd = (v_uv - u_gl.yz) * vec2(u_res.x / u_res.y, 1.0);
  col += u_gc * u_gl.x * exp(-dot(gd, gd) / (u_gl.w * u_gl.w));   // a faint glow behind the focus: the scene has air
  vec2 sd = (v_uv - u_g2.yz) * vec2(u_res.x / u_res.y, 1.0);
  col += u_g2c * u_g2.x * exp(-(sd.x * sd.x / (u_g2.w * u_g2.w * 10.0) + sd.y * sd.y / (u_g2.w * u_g2.w)));   // the screen's light spilling on the stage floor
  if (u_thk > 0.0) {   // ink mode: the picture thins behind the opening's text, so that dark text on paper reads (a soft edge, about 56 px at 720 px high)
    vec2 hc = 0.5 * (u_th.xy + u_th.zw), hs = 0.5 * (u_th.zw - u_th.xy);
    vec2 dd = (abs(v_uv - hc) - hs) * u_res;
    col *= 1.0 - u_thk * (1.0 - smoothstep(0.0, 56.0 * u_res.y / 720.0, max(dd.x, dd.y)));
  }
  col = shoulder(col * u_q.z);
  float asp = u_res.x / u_res.y;
  float vig = smoothstep(0.25, 1.1, length(d * vec2(asp, 1.0)));
  col = mix(col, u_bg * 0.6, vig * u_q.y);
  vec3 s = lin2srgb(col);
  if (u_ink.w > 0.0) {
    vec3 t = clamp(INK_SAT * clamp(INK_HUE * (vec3(1.0) - s), 0.0, 1.0), 0.0, 1.0);
    s = mix(s, lin2srgb(u_ink.rgb) * t, u_ink.w);
  }
  float n = h1(uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(u_p.w) * 26699u) - 0.5;
  o = vec4(s + n * u_p.y, 1.0);
}`

// Light shafts: radial streaks from a light point (u_l.xy in uv, u_l.z strength) through the quarter-resolution glow.
export const SHAFT_FS = `${KOZOS}
in vec2 v_uv; uniform sampler2D u_src; uniform vec3 u_l; out vec4 o;
void main(){
  vec2 stp = (u_l.xy - v_uv) * (0.85 / 28.0);
  float j = h1(uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + 17u);   // fixed integer hash: breaks banding, never random
  vec2 p = v_uv + stp * j; vec3 acc = vec3(0.0); float w = 1.0;
  for (int i = 0; i < 28; i++) { p += stp; acc += texture(u_src, p).rgb * w; w *= 0.945; }
  o = vec4(acc / 28.0 * u_l.z, 1.0);
}`
