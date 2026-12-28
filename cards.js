// Card artwork: the faces used in the 3D scene and on the share image are the same drawing.
const INK = {
  Common: '#a3abb8', Uncommon: '#22c55e', Rare: '#3b82f6', Epic: '#a855f7',
  Legendary: '#fbbf24', Mythic: '#f43f5e', Apex: '#ffffff', Limited: '#2dd4bf',
}
const DISPLAY = (size, width = 'ultra-expanded') => `900 ${width} ${size}px Anybody, sans-serif`
const BODY = (size) => `700 ${size}px "Albert Sans", system-ui, sans-serif`
const count = (n) => n.toLocaleString('en-US')
const thumb = (yt, size = 'mqdefault') => `https://i.ytimg.com/vi/${yt}/${size}.jpg`

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    // Anonymous CORS lets the picture be used in WebGL and in the saved image.
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}
async function loadArt(yt) {
  if (!yt) return null
  const hd = await loadImage(thumb(yt, 'maxresdefault'))
  // YouTube answers with a tiny grey placeholder when there is no HD picture.
  return hd && hd.naturalWidth > 300 ? hd : loadImage(thumb(yt))
}

function cover(c, img, x, y, w, h) {
  const { width, height } = img
  const k = Math.max(w / width, h / height)
  const sw = w / k
  const sh = h / k
  c.drawImage(img, (width - sw) / 2, (height - sh) / 2, sw, sh, x, y, w, h)
}

function fitFont(c, str, size, max, font) {
  do c.font = font(size)
  while (c.measureText(str).width > max && --size > 6)
  return size
}

// Card design copied from the game's stylesheet; sizes are shares of the card's inner width.
const GAME = (size, weight = 700) => `${weight} ${size}px "Exo 2", system-ui, sans-serif`
const FRAME = 0.036
const CORNER = 0.046

function blend(a, b, t) {
  const p = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `rgb(${x.map((v, i) => Math.round(v * t + y[i] * (1 - t))).join(' ')})`
}

function ramp(c, x0, y0, x1, y1, colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

// Shown where a level's picture is missing or still loading; app.js draws the demon on it.
const blank = document.createElement('canvas')
blank.width = 320
blank.height = 180

function drawFace(c, x, y, w, h, card, img) {
  const tc = card.tier === 'Apex' ? '#fde68a' : INK[card.tier] ?? '#9ca3af'
  const deep = card.tier === 'Legendary' ? [0.9, 0.74] : [0.78, 0.58]
  c.textBaseline = 'alphabetic'

  // Frame
  if (card.tier === 'Apex') {
    const g = c.createConicGradient(-Math.PI / 2, x + w / 2, y + h / 2)
    ;['#f43f5e', '#f59e0b', '#22c55e', '#22d3ee', '#a855f7', '#f43f5e'].forEach((color, i) => g.addColorStop(i / 5, color))
    c.fillStyle = g
  } else if (card.holo) c.fillStyle = ramp(c, x, y, x + w, y + h, ['#d9c2e6', '#b9e3ea', '#ece0b0', '#bfe6c9', '#c5c4ea', '#e2c3dc'])
  else if (card.tier === 'Limited') c.fillStyle = ramp(c, x, y, x + w, y + h, ['#2dd4bf', '#07090d', '#1b2a30', '#07090d', '#2dd4bf'])
  else c.fillStyle = ramp(c, x + w * 0.3, y, x + w * 0.7, y + h, [blend(tc, '#3a3430', deep[0]), blend(tc, '#1d1a18', deep[1])])
  c.fillRect(x, y, w, h)

  // Dark inside
  const f = w * FRAME
  const ix = x + f
  const iy = y + f
  const iw = w - f * 2
  const ih = h - f * 2
  const u = iw / 158 // one CSS pixel of the game's normal card size
  const inside = () => {
    c.beginPath()
    c.roundRect(ix, iy, iw, ih, iw * 0.03)
  }
  inside()
  c.strokeStyle = blend(tc, '#ffffff', 0.55)
  c.lineWidth = 4 * u
  c.stroke()
  c.strokeStyle = 'rgb(0 0 0 / .75)'
  c.lineWidth = 2 * u
  c.stroke()
  c.fillStyle = ramp(c, 0, iy, 0, iy + ih, ['#23212a', '#17161c'])
  c.fill()
  c.save()
  inside()
  c.clip()
  const glow = c.createRadialGradient(ix + iw / 2, iy + ih * 1.1, 0, ix + iw / 2, iy + ih * 1.1, iw)
  glow.addColorStop(0, tc + '38')
  glow.addColorStop(1, tc + '00')
  c.fillStyle = glow
  c.fillRect(ix, iy, iw, ih)

  // Rank and tier badge
  const pad = 8 * u
  const mid = iy + 16 * u
  c.fillStyle = '#efe9dd'
  c.textAlign = 'left'
  if (card.rank) {
    c.font = GAME(iw * 0.11, 800)
    c.fillText('#' + count(card.rank), ix + pad, mid + iw * 0.038)
  }
  if (card.tier) {
    const label = card.tier.toUpperCase()
    c.font = GAME(iw * 0.055)
    if ('letterSpacing' in c) c.letterSpacing = `${iw * 0.0033}px`
    const bw = c.measureText(label).width + 12 * u
    c.fillStyle = blend(tc, '#2a2420', 0.82)
    c.beginPath()
    c.roundRect(ix + iw - pad - bw, mid - 8 * u, bw, 16 * u, 4 * u)
    c.fill()
    c.fillStyle = '#17130f'
    c.fillText(label, ix + iw - pad - bw + 6 * u, mid + iw * 0.02)
    if ('letterSpacing' in c) c.letterSpacing = '0px'
  }

  // Picture
  const tw = iw - pad * 2
  const th = (tw * 9) / 16
  const ty = iy + 32 * u
  c.beginPath()
  c.roundRect(ix + pad, ty, tw, th, 3 * u)
  c.strokeStyle = blend(tc, '#8a8792', 0.45)
  c.lineWidth = 3.5 * u
  c.stroke()
  c.fillStyle = '#000'
  c.fill()
  c.save()
  c.clip()
  cover(c, img ?? blank, ix + pad, ty, tw, th)
  c.restore()

  // Name, up to two lines
  const size = iw * 0.095
  c.font = GAME(size)
  c.fillStyle = '#efe9dd'
  const lines = ['']
  for (const word of (card.name ?? '').split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
    if (lines.at(-1) && c.measureText(next).width > tw) lines.push(word)
    else lines[lines.length - 1] = next
  }
  if (lines.length > 2) lines.splice(1, lines.length, lines[1] + '…')
  lines.forEach((line, i) => c.fillText(line, ix + pad, ty + th + pad + size * (0.95 + i * 1.15), tw))

  if (card.holo) {
    c.font = GAME(iw * 0.055, 800)
    const bw = c.measureText('✦ HOLO').width + 12 * u
    const by = iy + ih - pad - 13 * u
    c.fillStyle = ramp(c, ix + pad, 0, ix + pad + bw, 0, ['#f0abfc', '#67e8f9', '#fde68a'])
    c.beginPath()
    c.roundRect(ix + pad, by, bw, 13 * u, 4 * u)
    c.fill()
    c.fillStyle = '#050510'
    c.fillText('✦ HOLO', ix + pad + 6 * u, by + 9.6 * u)
    c.strokeStyle = 'rgb(255 255 255 / .06)'
    c.lineWidth = u
    for (let d = -ih; d < iw; d += 9 * u) {
      c.beginPath()
      c.moveTo(ix + d, iy)
      c.lineTo(ix + d + ih, iy + ih)
      c.stroke()
    }
  }
  c.restore()
}

// Rainbow foil for the share image: the same formula as the card shader in scene.js, so both look alike.
function drawFoil(c) {
  const { width, height } = c.canvas
  const image = c.getImageData(0, 0, width, height)
  const px = image.data
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const u = x / width
      const v = y / height
      const hue = (u * 0.75 + v * 0.95) * 1.5 + 0.1
      const shine = 34 * Math.exp(-(((u * 0.8 + v - 0.72) / 0.16) ** 2)) // light catching the foil
      for (let k = 0; k < 3; k++) {
        const stripe = 0.8 + 0.2 * Math.cos(Math.PI * 2 * (hue + [0, 0.67, 0.33][k]))
        const dodged = Math.min(255, px[i + k] / Math.max(1 - stripe, 0.1))
        px[i + k] = px[i + k] * 0.55 + dodged * 0.45 + shine
      }
    }
  }
  c.putImageData(image, 0, 0)
}

function drawBack(c, x, y, w, h, demon) {
  const g = c.createRadialGradient(x + w / 2, y + h * 0.45, 0, x + w / 2, y + h * 0.45, h * 0.62)
  g.addColorStop(0, '#4c1311')
  g.addColorStop(0.55, '#2a0b0a')
  g.addColorStop(0.85, '#1c0807')
  c.fillStyle = g
  c.fillRect(x, y, w, h)
  const f = w * FRAME
  c.strokeStyle = '#6a1a16'
  c.lineWidth = f * 2.4
  c.strokeRect(x, y, w, h)
  c.strokeStyle = 'rgb(168 52 44 / .6)'
  c.lineWidth = f * 0.3
  c.strokeRect(x + f * 1.5, y + f * 1.5, w - f * 3, h - f * 3)
  if (!demon) return
  const dw = w * 0.42
  const dh = (dw * demon.naturalHeight) / demon.naturalWidth
  c.drawImage(demon, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
}

/* Share image */

// Where this page is hosted. Opened from disk it has no address yet, so the card holds its place with a placeholder.
const PAGE_URL = location.protocol === 'file:' ? '' : (location.origin + location.pathname).replace(/index\.html$/, '')
const siteLink = () => PAGE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '') || 'your-link-goes-here'

function drawAvatar(c, x, y, r, s, img) {
  const circle = (radius, fill) => {
    c.fillStyle = fill
    c.beginPath()
    c.arc(x, y, radius, 0, Math.PI * 2)
    c.fill()
  }
  circle(r, ramp(c, x - r, y - r, x + r, y + r, s.colors))
  circle(r - 7, '#fff')
  c.save()
  circle(r - 12, s.colors[0])
  c.clip()
  if (img) cover(c, img, x - r, y - r, r * 2, r * 2)
  else {
    c.fillStyle = '#000'
    c.font = DISPLAY(r)
    c.textAlign = 'center'
    c.fillText([...s.username][0]?.toUpperCase() ?? '', x, y + r * 0.35)
  }
  c.restore()
}

async function drawShare(canvas, s) {
  const W = (canvas.width = 1080)
  const H = (canvas.height = 1350)
  const M = 60
  const c = canvas.getContext('2d')
  const five = s.rarest ? [s.rarest, ...s.gallery.filter((g) => g.id !== s.rarest.id)].slice(0, 5) : []
  const [arts, avatar] = await Promise.all([
    Promise.all(five.map((card) => loadArt(card.yt))),
    s.avatar && loadImage(s.avatar + '?size=256'),
    document.fonts.load(DISPLAY(80)).catch(() => {}),
    document.fonts.load(BODY(30)).catch(() => {}),
    document.fonts.load(GAME(30)).catch(() => {}),
  ])
  c.fillStyle = '#fff'
  c.fillRect(0, 0, W, H)

  // Backdrop: the rarest card's art, shrunk and enlarged again, which blurs it in every browser.
  const top = 632
  c.imageSmoothingQuality = 'high'
  c.save()
  c.beginPath()
  c.rect(0, 0, W, top)
  c.clip()
  c.fillStyle = '#000'
  c.fillRect(0, 0, W, top)
  if (arts[0]) {
    const tiny = document.createElement('canvas')
    tiny.width = 24
    tiny.height = 14
    tiny.getContext('2d').drawImage(arts[0], 0, 0, 24, 14)
    c.drawImage(tiny, 0, 0, 24, 14, -60, -40, W + 120, top + 80)
    c.fillStyle = 'rgb(0 0 0 / .28)'
    c.fillRect(0, 0, W, top)
  }

  // The five rarest cards, best one in front
  const w = 356
  const h = w * 1.4
  for (const i of [3, 4, 1, 2, 0]) {
    if (!five[i]) continue
    const side = i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.ceil(i / 2)
    c.save()
    c.translate(W / 2 + side * 184, 322 + Math.abs(side) * 30)
    c.rotate(side * 0.13)
    c.scale(1 - Math.abs(side) * 0.1, 1 - Math.abs(side) * 0.1)
    c.beginPath()
    c.roundRect(-w / 2, -h / 2, w, h, w * CORNER)
    c.shadowColor = 'rgb(0 0 0 / .55)'
    c.shadowBlur = 40
    c.shadowOffsetY = 18
    c.fill()
    c.shadowColor = 'transparent'
    c.clip()
    const card = document.createElement('canvas')
    card.width = w * 2
    card.height = h * 2
    const cc = card.getContext('2d', { willReadFrequently: true })
    drawFace(cc, 0, 0, card.width, card.height, five[i], arts[i])
    if (five[i].holo) drawFoil(cc)
    c.drawImage(card, -w / 2, -h / 2, w, h)
    c.restore()
  }
  c.restore()

  // Collection per tier
  s.tiers.forEach((t, i) => {
    const tw = W / 7
    const color = t.tier === 'Apex' ? '#000' : INK[t.tier]
    c.fillStyle = color
    c.globalAlpha = 0.25
    c.fillRect(i * tw, top + 8, tw, 18)
    c.globalAlpha = 1
    c.fillRect(i * tw, top + 8, t.total ? (tw * t.owned) / t.total : 0, 18)
  })

  // Who it is
  drawAvatar(c, M + 72, 758, 72, s, avatar)
  const left = M + 172
  c.textAlign = 'left'
  c.fillStyle = '#000'
  fitFont(c, s.username, 80, W - M - left, DISPLAY)
  c.fillText(s.username, left, 762)
  const since = s.since && `Playing since ${new Date(s.since).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`
  c.fillStyle = '#41464f'
  c.font = BODY(31)
  c.fillText([s.clan && `[${s.clan}]`, since].filter(Boolean).join('  ·  '), left, 812, W - M - left)

  const cells = [
    [count(s.packs), 'packs opened'],
    [count(s.cards), 'cards owned'],
    [count(s.owned), `of ${count(s.total)} levels`],
    [count(s.holos), 'holo cards'],
    s.trades.count && [count(s.trades.count), s.trades.count === 1 ? 'trade' : 'trades'],
    s.duels.matches.length && [`${count(s.duels.wins)}–${count(s.duels.losses)}`, 'duel record'],
    s.dry.best > 1 && [count(s.dry.best), 'pack dry streak'],
  ].filter(Boolean).slice(0, 6)
  const col = (W - M * 2 - 40) / 2
  cells.forEach(([value, label], i) => {
    const x = M + (i % 2) * (col + 40)
    const y = 922 + Math.floor(i / 2) * 126
    c.fillStyle = '#000'
    fitFont(c, value, 74, col, DISPLAY)
    c.fillText(value, x, y)
    c.fillStyle = '#41464f'
    c.font = BODY(31)
    c.fillText(label, x, y + 42)
  })

  // Footer in the player's profile colour
  const theme = s.theme ?? INK.Limited
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(theme.slice(k, k + 2), 16))
  c.fillStyle = theme
  c.fillRect(0, H - 112, W, 112)
  c.fillStyle = r * 0.3 + g * 0.59 + b * 0.11 > 120 ? '#000' : '#fff'
  c.font = DISPLAY(30)
  c.fillText('EDG Wrapped 2026', M, H - 60)
  c.font = BODY(23)
  c.fillText(`Unofficial fan project  ·  As of ${new Date(s.exportedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, M, H - 25)
  c.textAlign = 'right'
  fitFont(c, siteLink(), 34, 430, BODY)
  c.fillText(siteLink(), W - M, H - 45)
}
