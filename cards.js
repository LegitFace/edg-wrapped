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

const HOLO = ['#f0abfc', '#67e8f9', '#fde68a']
// The game's own odds per pack: five cards, and one in ten copies is holo.
const odds = (card) => (card.p ? `1 in ${count(Math.round(1 / (1 - (1 - card.p * (card.holo ? 0.1 : 0.9)) ** 5)))} packs` : '')
const fullName = (card) => (card.holo ? 'HOLO ' : '') + card.name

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

// Writes a line from x to the right. The word HOLO at its start gets the colours the game gives holo text,
// plus an outline where they would be too pale for the background.
function drawLine(c, line, x, y, max, outline = 0) {
  const ink = c.fillStyle
  if (/^HOLO( |$)/.test(line)) {
    const end = x + c.measureText('HOLO').width
    c.fillStyle = ramp(c, x, 0, end, 0, HOLO)
    c.fillStyle.addColorStop(1, ink)
    if (outline) {
      c.strokeStyle = ink
      c.lineWidth = outline
      c.lineJoin = 'round'
      c.strokeText('HOLO', x, y)
    }
  }
  c.fillText(line, x, y, max)
  c.fillStyle = ink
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
    c.fillStyle = ramp(c, ix + pad, 0, ix + pad + bw, 0, HOLO)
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
  c.imageSmoothingQuality = 'high'
  const top = s.mostCopies[0]
  const picks = [
    top && { card: { ...top, holo: false }, label: 'Most owned', note: `${count(top.count)} ${top.count === 1 ? 'copy' : 'copies'}` },
    s.rarest && { card: s.rarest, label: s.rarestIs.replace('r', 'R'), note: [s.rarest.rank && `#${count(s.rarest.rank)}`, s.rarest.tier].filter(Boolean).join('  ·  '), small: odds(s.rarest) },
  ].filter(Boolean)
  const [arts, avatar] = await Promise.all([
    Promise.all(picks.map(({ card }) => loadArt(card.yt))),
    s.avatar && loadImage(s.avatar + '?size=256'),
    document.fonts.load(DISPLAY(80)).catch(() => {}),
    document.fonts.load(BODY(30)).catch(() => {}),
    document.fonts.load(GAME(30)).catch(() => {}),
  ])
  c.fillStyle = '#fff'
  c.fillRect(0, 0, W, H)

  // Who it is, on the player's profile colour
  const head = 312
  const theme = s.theme ?? INK.Limited
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(theme.slice(k, k + 2), 16))
  c.fillStyle = theme
  c.fillRect(0, 0, W, head)
  drawAvatar(c, M + 100, head / 2, 100, s, avatar)
  const left = M + 236
  c.textAlign = 'left'
  c.fillStyle = r * 0.3 + g * 0.59 + b * 0.11 > 120 ? '#000' : '#fff'
  const size = fitFont(c, s.username, 124, W - M - left, DISPLAY)
  const line = head / 2 + (size * 0.73 - (s.top ? 134 : 58)) / 2 // keeps the name and what is under it in the middle
  c.fillText(s.username, left, line)
  const since = s.since && `Playing since ${new Date(s.since).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`
  c.font = BODY(34)
  c.fillText([s.clan && `[${s.clan}]`, since].filter(Boolean).join('  ·  '), left, line + 58, W - M - left)
  if (s.top) {
    const label = `Top ${showPercent(s.top)}% of collectors`
    c.font = DISPLAY(26)
    c.beginPath()
    c.roundRect(left, line + 82, c.measureText(label).width + 36, 52, 10)
    c.fill()
    c.fillStyle = theme
    c.fillText(label, left + 18, line + 118)
  }

  // Collection per tier
  s.tiers.forEach((t, i) => {
    const tw = W / 7
    c.fillStyle = t.tier === 'Apex' ? '#000' : INK[t.tier]
    c.globalAlpha = 0.25
    c.fillRect(i * tw, head, tw, 18)
    c.globalAlpha = 1
    c.fillRect(i * tw, head, t.total ? (tw * t.owned) / t.total : 0, 18)
  })

  const cells = [
    [count(s.packs), 'packs opened'],
    [count(s.cards), 'cards owned'],
    [count(s.owned), `of ${count(s.total)} levels`],
    [count(s.holos), 'holo cards'],
    s.trades.count && (s.trades.declined
      ? [`${count(s.trades.count)}/${count(s.trades.declined)}`, 'trades accepted / declined']
      : [count(s.trades.count), s.trades.count === 1 ? 'trade' : 'trades']),
    s.duels.matches.length && [`${count(s.duels.wins)}–${count(s.duels.losses)}`, 'duel record'],
    s.dry.best > 1 && [count(s.dry.best), 'pack dry streak'],
  ].filter(Boolean).slice(0, 6)
  const col = (W - M * 2 - 40) / 2
  const row = 480 / Math.ceil(cells.length / 2)
  cells.forEach(([value, label], i) => {
    const x = M + (i % 2) * (col + 40)
    const y = 336 + Math.floor(i / 2) * row + row / 2
    c.fillStyle = '#000'
    fitFont(c, value, 88, col, DISPLAY)
    c.fillText(value, x, y + 22)
    c.fillStyle = '#41464f'
    c.font = BODY(34)
    c.fillText(label, x, y + 66)
  })

  // Two cards that say something about this player
  const strip = 850
  const foot = H - 112
  c.fillStyle = '#241f2b'
  c.fillRect(0, strip, W, foot - strip)
  const w = 216
  const h = w * 1.4
  picks.forEach(({ card, label, note, small }, i) => {
    const x = M + i * (col + 40)
    c.save()
    c.translate(x + w / 2, (strip + foot) / 2)
    c.rotate(-0.05)
    c.beginPath()
    c.roundRect(-w / 2, -h / 2, w, h, w * CORNER)
    c.shadowColor = 'rgb(0 0 0 / .55)'
    c.shadowBlur = 30
    c.shadowOffsetY = 12
    c.fill()
    c.shadowColor = 'transparent'
    c.clip()
    const face = document.createElement('canvas')
    face.width = w * 2
    face.height = h * 2
    const fc = face.getContext('2d', { willReadFrequently: true })
    drawFace(fc, 0, 0, face.width, face.height, card, arts[i])
    if (card.holo) drawFoil(fc)
    c.drawImage(face, -w / 2, -h / 2, w, h)
    c.restore()

    const tx = x + w + 32
    const room = col - w - 32
    const mid = (strip + foot) / 2 - (small ? 16 : 0)
    c.fillStyle = '#fff'
    // Long names go on two narrower lines, split where the longer line is shortest.
    const name = fullName(card)
    const words = name.split(' ')
    const longer = (pair) => (c.measureText(pair[0]).width > c.measureText(pair[1]).width ? pair[0] : pair[1])
    c.font = DISPLAY(46)
    let lines = [name]
    if (words.length > 1 && c.measureText(name).width > room) {
      const splits = words.slice(1).map((_, k) => [words.slice(0, k + 1).join(' '), words.slice(k + 1).join(' ')])
      lines = splits.sort((p, q) => c.measureText(longer(p)).width - c.measureText(longer(q)).width)[0]
    }
    const size = fitFont(c, lines[1] ? longer(lines) : lines[0], 46, room, lines[1] ? (z) => DISPLAY(z, 'normal') : DISPLAY)
    const first = mid + 12 - ((lines.length - 1) * size) / 2
    const bottom = first + (lines.length - 1) * size
    lines.forEach((line, k) => drawLine(c, line, tx, first + k * size, room))
    c.font = BODY(28)
    c.fillText(label, tx, first - size - 6)
    c.fillText(note, tx, bottom + 46, room)
    if (small) {
      c.fillStyle = '#cbc6d3'
      c.font = BODY(22)
      c.fillText(small, tx, bottom + 80, room)
    }
  })

  // Footer
  c.fillStyle = '#000'
  c.fillRect(0, foot, W, H - foot)
  c.fillStyle = '#fff'
  c.font = DISPLAY(30)
  c.fillText('EDG Wrapped 2026', M, H - 60)
  c.font = BODY(23)
  c.fillText(`Unofficial fan project  ·  As of ${new Date(s.exportedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, M, H - 25)
  // The link stands out in a white box
  fitFont(c, siteLink(), 32, 400, BODY)
  const box = c.measureText(siteLink()).width + 40
  c.beginPath()
  c.roundRect(W - M - box, foot + 26, box, 60, 10)
  c.fill()
  c.fillStyle = '#000'
  c.fillText(siteLink(), W - M - box + 20, foot + 66)
}
