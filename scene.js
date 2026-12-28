// One set of 3D cards that rearranges itself for every slide.
// World units are CSS pixels at z = 0 with the origin in the middle of the screen, so cards line up with the page.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * (3 - 2 * t)
const outCubic = (t) => 1 - (1 - t) ** 3
const outBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2
const TAU = Math.PI * 2
const rand = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5; return s - Math.floor(s) }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

const MAX = 5000
const F = 17 // floats per card: position 3, rotation 3, size 2, colour 3, foil 1, picture rect 4, picture source 1
const PLAIN = 2
const RAISED = 1.2 // like 1, a picture from the big sheet, but with a drop shadow; packs (3) always have one

const TURN = `
vec3 turn(vec3 v, vec3 r){
  vec3 s = sin(r), c = cos(r);
  v = vec3(v.x*c.z - v.y*s.z, v.x*s.z + v.y*c.z, v.z);
  v = vec3(v.x*c.y + v.z*s.y, v.y, -v.x*s.y + v.z*c.y);
  return vec3(v.x, v.y*c.x - v.z*s.x, v.y*s.x + v.z*c.x);
}
uniform vec2 uScreen; uniform float uD; uniform vec3 uView; uniform vec2 uDepth;
vec4 project(vec3 p){
  float w = (uD - p.z) / uD;
  return vec4(p.xy * 2. / uScreen, uDepth.x * w + uDepth.y, w);
}`
const CARD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q; layout(location=1) in vec3 pos; layout(location=2) in vec3 rot; layout(location=3) in vec2 size;
layout(location=4) in vec3 color; layout(location=5) in float foil; layout(location=6) in vec4 rect; layout(location=7) in float tex;
out vec2 vq; out vec3 vn; out float vz; flat out vec2 vsize; flat out vec3 vcolor; flat out float vfoil; flat out vec4 vrect; flat out float vtex;
uniform float uShadow;
${TURN}
void main(){
  if (uShadow > .5) {
    // A soft dark copy just behind the card, a little lower. The depth test keeps it off anything in front.
    float soft = size.x * .16;
    vec2 s = size + soft * 2.;
    vec3 p = turn(turn(vec3(q * s, -1.5), rot) + pos, uView);
    vec2 d = vec2(.03, -.05) * size.y;
    vec3 n = turn(turn(vec3(0., 0., 1.), rot), uView);
    p += vec3(d, -dot(n.xy, d) / (abs(n.z) < .2 ? .2 : n.z)); // slides along the card's own plane, so it stays behind it
    vq = q * s; vsize = size; vz = soft;
    bool raised = tex > 2.5 || (tex > 1.1 && tex < 1.5);
    gl_Position = raised ? project(p) : vec4(2., 2., 2., 1.);
    return;
  }
  vec3 p = turn(turn(vec3(q * size, 0.), rot) + pos, uView);
  vn = turn(turn(vec3(0., 0., 1.), rot), uView);
  vq = q; vz = p.z; vsize = size; vcolor = color; vfoil = foil; vrect = rect; vtex = tex;
  gl_Position = project(p);
}`
const CARD_FS = `#version 300 es
precision highp float;
in vec2 vq; in vec3 vn; in float vz; flat in vec2 vsize; flat in vec3 vcolor; flat in float vfoil; flat in vec4 vrect; flat in float vtex;
uniform sampler2D uAtlas; uniform sampler2D uBig; uniform vec4 uBack; uniform vec3 uFog; uniform float uTime; uniform float uShadow;
out vec4 o;
void main(){
  if (uShadow > .5) {
    vec2 e = abs(vq) - vsize * .5;
    float far = length(max(e, 0.)) + min(max(e.x, e.y), 0.);
    o = vec4(0., 0., 0., .5 * (1. - smoothstep(-vz * .5, vz, far)));
    return;
  }
  float side = min(vsize.x, vsize.y);
  float r = side * .046;
  vec2 d = abs(vq * vsize) - vsize * .5 + r;
  float sdf = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r;
  float a = clamp(.5 - sdf / max(fwidth(sdf), 1e-4), 0., 1.);
  vec2 uv = vec2(vq.x + .5, .5 - vq.y);
  vec3 n = normalize(vn);
  bool pack = vtex > 2.5;
  vec4 face;
  if (!gl_FrontFacing && !pack) { n = -n; face = texture(uBig, uBack.xy + vec2(1. - uv.x, uv.y) * uBack.zw); }
  else if (vtex < .5) face = texture(uAtlas, vrect.xy + uv * vrect.zw);
  else if (vtex < 1.5 || pack) face = texture(uBig, vrect.xy + uv * vrect.zw);
  else face = vec4(mix(vcolor, vec3(1.), smoothstep(-side * .07, -side * .05, sdf)), 1.);
  // Foil packs bulge a little, which makes the light roll over them
  if (pack) { a = face.a; n = normalize(n + vec3(vq.x * .9 + .05 * sin(vq.y * 40.), vq.y * .35 + .06 * sin(vq.x * 23. + vq.y * 9.), 0.)); }
  if (a < .02) discard;
  vec3 l = normalize(vec3(-.35, .5, .8));
  vec3 col = face.rgb / max(face.a, .01);
  col *= .62 + .42 * max(dot(n, l), 0.);
  float spec = pow(max(dot(n, normalize(l + vec3(0., 0., 1.))), 0.), 46.);
  col += spec * (pack ? .5 : .22);
  float h = dot(n.xy, vec2(1.7, 2.3)) + uv.x * .75 + uv.y * .95 + uTime * .06;
  vec3 hue = .5 + .5 * cos(6.2832 * (h + vec3(0., .33, .67)));
  // The game's foil: pastel stripes, colour-dodged over the card at a little under half strength
  vec3 stripe = pack ? hue : .8 + .2 * cos(6.2832 * (h * 1.5 + vec3(0., .67, .33)));
  vec3 dodged = pack ? col * .85 + hue * .3 : min(vec3(1.), col / max(1. - stripe, .1));
  col = mix(col, dodged, vfoil * .45);
  col = mix(col, uFog, clamp((-vz - 250.) / 2600., 0., .92));
  o = vec4(col, 1.) * a;
}`
const TEXT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q; uniform vec3 uPos; uniform vec3 uRot; uniform vec2 uSize; out vec2 uv;
${TURN}
void main(){ uv = vec2(q.x + .5, .5 - q.y); gl_Position = project(turn(turn(vec3(q * uSize, 0.), uRot) + uPos, uView)); }`
const TEXT_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uText; uniform float uAlpha; out vec4 o;
void main(){ o = texture(uText, uv) * uAlpha; }`

const scene = {
  ok: false, W: 1, H: 1, D: 1000, n: MAX, spin: 0, spinV: 0, drag: false,
  mx: 0, my: 0, px: 0, py: 0, // eased pointer (-1..1) and pointer in world pixels
  data: new Float32Array(MAX * F), from: new Float32Array(MAX * F),
  look: null, start: 0, fog: [0.92, 0.93, 0.95],
}
const view = document.getElementById('view')
const gl = view.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })

/* Picture sheets: `atlas` holds many small faces, `big` a few large ones. */
const CELL_W = 204
const CELL_H = 286
const CELLS = 70
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const atlas = { canvas: sheet(2048, 2048), dirty: true }
const big = { canvas: sheet(2048, 2048), dirty: true }
const cellRect = (i) => [((i % 10) * CELL_W + 1) / 2048, (Math.floor(i / 10) * CELL_H + 1) / 2048, (CELL_W - 2) / 2048, (CELL_H - 2) / 2048]
const slot = (x, y, w, h) => ({ x, y, w, h, rect: [(x + 1) / 2048, (y + 1) / 2048, (w - 2) / 2048, (h - 2) / 2048] })
const SLOT = {
  one: slot(0, 0, 720, 1008), two: slot(730, 0, 720, 1008),
  pack: slot(0, 1020, 668, 1005), back: slot(730, 1020, 500, 700),
  // Cards without a level on them, one per tier
  Common: slot(1240, 1020, 390, 546), Rare: slot(1640, 1020, 390, 546),
  Uncommon: slot(1460, 0, 260, 364), Epic: slot(1730, 0, 260, 364),
  Legendary: slot(1460, 374, 260, 364), Mythic: slot(1730, 374, 260, 364), Apex: slot(1240, 1576, 260, 364),
  end: slot(1510, 1576, 330, 462),
}
const PACK_CUT = 0.09 // share of the pack that tears off
const packRect = ([x, y, w, h], top) => (top ? [x, y, w, h * PACK_CUT] : [x, y + h * PACK_CUT, w, h * (1 - PACK_CUT)])

function drawSlot(name, paint) {
  const s = SLOT[name]
  const c = big.canvas.getContext('2d')
  c.clearRect(s.x, s.y, s.w, s.h)
  paint(c, s.x, s.y, s.w, s.h)
  big.dirty = true
}

let programs, textTex, quad
function setupScene() {
  if (gl) {
    const build = (vs, fs) => {
      const p = gl.createProgram()
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(type)
        gl.shaderSource(sh, src)
        gl.compileShader(sh)
        gl.attachShader(p, sh)
      }
      gl.linkProgram(p)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error(gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'))
        return null
      }
      const u = {}
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(p, i)
        u[name] = gl.getUniformLocation(p, name)
      }
      return { p, u }
    }
    programs = { card: build(CARD_VS, CARD_FS), text: build(TEXT_VS, TEXT_FS) }
    scene.ok = !!(programs.card && programs.text)
  }
  if (scene.ok) {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    scene.buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, scene.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, scene.data.byteLength, gl.DYNAMIC_DRAW)
    let offset = 0
    ;[3, 3, 2, 3, 1, 4, 1].forEach((size, i) => {
      gl.enableVertexAttribArray(i + 1)
      gl.vertexAttribPointer(i + 1, size, gl.FLOAT, false, F * 4, offset * 4)
      gl.vertexAttribDivisor(i + 1, 1)
      offset += size
    })
    const texture = (unit, mips) => {
      const t = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      return t
    }
    atlas.unit = 0
    big.unit = 1
    texture(0, true)
    texture(1, true)
    textTex = texture(2, false)
  }
  document.body.classList.toggle('flat', !scene.ok)
}
setupScene()
// Phones short on memory drop the 3D view. The page shows plain text until it comes back.
view.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  scene.ok = false
  document.body.classList.add('flat')
})
view.addEventListener('webglcontextrestored', () => {
  setupScene()
  atlas.dirty = big.dirty = true
  layout()
})

let lastUpload = 0
function uploadSheets(now) {
  // Pictures arrive one by one, so uploads are batched.
  if (now - lastUpload < 0.25) return
  for (const s of [atlas, big]) {
    if (!s.dirty) continue
    s.dirty = false
    lastUpload = now
    gl.activeTexture(gl.TEXTURE0 + s.unit)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
}

function resizeScene() {
  const dpr = Math.min(2, devicePixelRatio || 1)
  scene.W = innerWidth
  scene.H = innerHeight
  scene.D = 1.35 * Math.max(scene.H, scene.W * 0.62)
  view.width = scene.W * dpr
  view.height = scene.H * dpr
  scene.dpr = dpr
}

/* The big line of text lives in the scene, so cards can pass in front of it and behind it. */
const words = { canvas: sheet(2, 2), size: [0, 0], pos: [0, 0], str: null, lines: null, at: -9, on: false }

function placeWords(node) {
  const css = getComputedStyle(node)
  const box = node.getBoundingClientRect()
  const size = parseFloat(css.fontSize)
  // Let the page decide the line breaks, then copy them.
  const lines = []
  const text = node.firstChild
  for (const m of text.data.matchAll(/\S+/g)) {
    const range = document.createRange()
    range.setStart(text, m.index)
    range.setEnd(text, m.index + m[0].length)
    const { top } = range.getBoundingClientRect()
    if (lines.length && Math.abs(lines.at(-1).top - top) < size / 2) lines.at(-1).str += ' ' + m[0]
    else lines.push({ top, str: m[0] })
  }
  const pad = size * 0.35
  Object.assign(words, {
    lines: lines.map((l) => l.str), font: size, pad, center: css.textAlign === 'center',
    lead: box.height / lines.length, box: [box.width, box.height],
    size: [box.width + pad * 2, box.height + pad * 2],
    pos: [box.left + box.width / 2 - scene.W / 2, scene.H / 2 - box.top - box.height / 2],
    str: null,
  })
}

function paintWords(str) {
  if (str === words.str) return
  words.str = str
  const { canvas, size, font, pad, lead, box, center } = words
  canvas.width = Math.ceil(size[0] * scene.dpr)
  canvas.height = Math.ceil(size[1] * scene.dpr)
  const c = canvas.getContext('2d')
  c.scale(scene.dpr, scene.dpr)
  c.font = DISPLAY(font)
  if ('letterSpacing' in c) c.letterSpacing = `${-0.03 * font}px`
  c.textAlign = center ? 'center' : 'left'
  const m = c.measureText('0')
  const base = (lead - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent
  ;(words.lines.length > 1 ? words.lines : [str]).forEach((line, i) => {
    const x = pad + (center ? box[0] / 2 : 0)
    c.fillStyle = '#000'
    c.fillStyle = holoInk(c, line, center ? x - c.measureText(line).width / 2 : x)
    c.fillText(line, x, pad + i * lead + base)
  })
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, textTex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
}

// Same rotation order as the shader, for moving whole groups of cards.
function turn(p, rx, ry, rz) {
  let { x, y, z } = p
  let s = Math.sin(rz), c = Math.cos(rz)
  ;[x, y] = [x * c - y * s, x * s + y * c]
  s = Math.sin(ry); c = Math.cos(ry)
  ;[x, z] = [x * c + z * s, -x * s + z * c]
  s = Math.sin(rx); c = Math.cos(rx)
  ;[y, z] = [y * c - z * s, y * s + z * c]
  p.x = x; p.y = y; p.z = z
}

const out = {}
function target(look, i, t) {
  // Cards a slide has no use for wait, invisible, in the distance.
  out.x = (rand(i) - 0.5) * scene.W * 2
  out.y = (rand(i + 0.5) - 0.5) * scene.H * 2
  out.z = -900
  out.rx = out.ry = out.rz = out.w = out.h = out.foil = 0
  out.c = WHITE
  out.r = NO_RECT
  out.tex = PLAIN
  if (i < look.n) look.form(i, t, out)
  return out
}
const WHITE = [1, 1, 1]
const NO_RECT = [0, 0, 0, 0]

function snapshot() {
  scene.from.set(scene.data)
  // Whole turns are dropped so nothing unwinds wildly on its way to the next slide.
  for (let i = 0; i < scene.n; i++) for (let k = 3; k < 6; k++) scene.from[i * F + k] %= TAU
}

// look: { n, form(i, t, out), delay(i), time, fog }
function show(look, now, keepFrom) {
  if (!keepFrom) snapshot()
  scene.look = look
  scene.start = now
  scene.spin = scene.spinV = 0
}

function render(now) {
  const { W, H, D, data, from, look } = scene
  if (!scene.ok || !look) return
  uploadSheets(now)
  const t = calm ? 7 : now - scene.start
  if (!scene.drag) scene.spinV *= 0.95
  scene.spin += scene.spinV

  const time = look.time ?? 1.5
  let last = 0
  let shadows = false
  for (let i = 0; i < scene.n; i++) {
    const j = i * F
    const o = target(look, i, t)
    const q = calm ? 1 : clamp((t - (look.delay && i < look.n ? look.delay(i) : rand(i) * 0.5)) / time)
    const e = smooth(outCubic(q))
    if (q >= 1) {
      data[j] = o.x; data[j + 1] = o.y; data[j + 2] = o.z
      data[j + 3] = o.rx; data[j + 4] = o.ry; data[j + 5] = o.rz
      data[j + 6] = o.w; data[j + 7] = o.h
    } else {
      // Cards swing out towards the viewer and tumble on the way.
      const arc = Math.sin(e * Math.PI)
      const seed = rand(i + 7)
      data[j] = mix(from[j], o.x, e) + arc * (seed - 0.5) * W * 0.35
      data[j + 1] = mix(from[j + 1], o.y, e) + arc * (rand(i + 9) - 0.5) * H * 0.4
      data[j + 2] = mix(from[j + 2], o.z, e) + arc * seed * D * 0.45
      data[j + 3] = mix(from[j + 3], o.rx, e) + arc * (seed - 0.5) * 5
      data[j + 4] = mix(from[j + 4], o.ry, e) + arc * (rand(i + 3) - 0.5) * 5
      data[j + 5] = mix(from[j + 5], o.rz, e)
      data[j + 6] = mix(from[j + 6], o.w, e)
      data[j + 7] = mix(from[j + 7], o.h, e)
    }
    const src = e > 0.35 || !from[j + 6] ? null : from // a card that was invisible has no old look to keep
    if (src) for (let k = 8; k < F; k++) data[j + k] = src[j + k]
    else {
      data[j + 8] = o.c[0]; data[j + 9] = o.c[1]; data[j + 10] = o.c[2]; data[j + 11] = o.foil
      data[j + 12] = o.r[0]; data[j + 13] = o.r[1]; data[j + 14] = o.r[2]; data[j + 15] = o.r[3]; data[j + 16] = o.tex
    }
    if (data[j + 6] > 0.3) {
      last = i + 1
      shadows ||= data[j + 16] === 3 || o.tex === RAISED
    }
  }
  for (let k = 0; k < 3; k++) scene.fog[k] = mix(scene.fog[k], look.fog[k], calm ? 1 : 0.07)

  gl.viewport(0, 0, view.width, view.height)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  const near = 0.04
  const far = (D + 7000) / D
  const common = ({ p, u }, tilt) => {
    gl.useProgram(p)
    gl.uniform2f(u.uScreen, W, H)
    gl.uniform1f(u.uD, D)
    gl.uniform3f(u.uView, scene.my * tilt, scene.mx * tilt * 1.4, 0)
    gl.uniform2f(u.uDepth, (far + near) / (far - near), (-2 * far * near) / (far - near))
  }

  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
  gl.disable(gl.BLEND)
  gl.depthMask(true)
  common(programs.card, 0.05)
  const u = programs.card.u
  gl.uniform1i(u.uAtlas, 0)
  gl.uniform1i(u.uBig, 1)
  gl.uniform4fv(u.uBack, SLOT.back.rect)
  gl.uniform3fv(u.uFog, scene.fog)
  gl.uniform1f(u.uTime, calm ? 0 : now % 1000)
  gl.bindBuffer(gl.ARRAY_BUFFER, scene.buffer)
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, last * F)
  gl.uniform1f(u.uShadow, 0)
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, last)
  if (shadows) {
    gl.uniform1f(u.uShadow, 1)
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, last)
    gl.depthMask(true)
  }

  if (words.on) {
    const age = calm ? 9 : now - words.at
    paintWords(words.text(age))
    const fly = outBack(clamp(age / 0.9))
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    // The text barely tilts, so it stays lined up with the lines under it.
    common(programs.text, 0.008)
    const v = programs.text.u
    gl.uniform1i(v.uText, 2)
    gl.uniform3f(v.uPos, words.pos[0], words.pos[1], (1 - fly) * -900)
    gl.uniform3f(v.uRot, (1 - fly) * -1.5, 0, 0)
    gl.uniform2f(v.uSize, ...words.size)
    gl.uniform1f(v.uAlpha, clamp(age / 0.25))
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.depthMask(true)
  }
}
