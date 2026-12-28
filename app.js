const $ = (id) => document.getElementById(id)
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? '' : 's'}`
const shortDate = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const HOME = '#2a0b0a' // the dark red of the game's card backs
const BLACK = [0.03, 0.03, 0.03]
const TINT = Object.fromEntries(Object.entries(INK).map(([k, v]) => [k, rgb(v)]))

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}
function appear(node, delay) {
  if (!calm) node.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { delay, duration: 600, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' })
}

/* Card pictures */

let faces = 0
let holos = [] // which faces get the moving foil
const face = (o, i) => {
  o.tex = 0
  o.r = RECTS[i % faces]
  o.foil = holos[i % faces]
}
const RECTS = Array.from({ length: CELLS }, (_, i) => cellRect(i))

const paintFace = (i, card, img) => {
  drawFace(atlas.canvas.getContext('2d'), (i % 10) * CELL_W, Math.floor(i / 10) * CELL_H, CELL_W, CELL_H, card, img)
  atlas.dirty = true
}

// Real cards for the start screen, a few from every tier. Each counts once its picture has loaded.
let samples = []
function loadSamples() {
  const tiers = TIERS.map((tier) => Object.values(LEVELS).filter((l) => l.tier === tier && l.active && l.yt)).filter((l) => l.length)
  const mine = (samples = [])
  for (let i = 0; i < 44; i++) {
    const from = tiers[i % tiers.length]
    const card = { ...from.splice(Math.floor(rand(i) * from.length), 1)[0], holo: i % 5 === 0 }
    if (!from.length) tiers.splice(tiers.indexOf(from), 1)
    Promise.all([loadImage(thumb(card.yt)), fonts]).then(([img]) => {
      if (!img || stats || mine !== samples) return
      paintFace(i, card, img)
      mine[i] = card
    })
  }
}

// `hold` keeps the start screen's cards on the sheet until the pack is open.
function loadFaces(s, hold) {
  // Half the sheet is the rarest cards, the rest a spread over everything else the player owns.
  const rest = s.gallery.slice(35)
  const picks = [...s.gallery.slice(0, 35), ...Array.from({ length: Math.min(35, rest.length) }, (_, i) => rest[Math.floor((i / 35) * rest.length)])]
  // Without any pictures the cards are plain, so there is always at least one face.
  if (!picks.length) picks.push({ name: '', tier: 'Common' })
  faces = picks.length
  holos = picks.map((card) => (card.holo ? 1 : 0))
  picks.forEach(async (card, i) => {
    const art = card.yt && loadImage(thumb(card.yt))
    await hold
    if (s === stats) paintFace(i, card, null)
    const img = await art
    if (img && s === stats) paintFace(i, card, img)
  })
  for (const [name, card] of [['one', s.mostCopies[0]], ['two', s.rarest], ['end', s.dry.end]]) {
    if (!card) continue
    // Only the rarest card is drawn as a holo; "most copies" counts both kinds.
    const shown = name === 'one' ? { ...card, holo: false } : card
    drawSlot(name, (...a) => drawFace(...a, shown, null))
    loadArt(card.yt).then((img) => {
      if (s === stats) drawSlot(name, (...a) => drawFace(...a, shown, img))
    })
  }
}

// Loose cards sway rather than spin, so their pictures stay in view.
function flutter(o, i, t) {
  o.rx = Math.sin(t * 0.9 + i) * 0.7
  o.ry = Math.sin(t * 0.7 + i * 1.7) * 0.95
  o.rz = (rand(i + 61) - 0.5) * 1.6 + Math.sin(t * 0.4 + i) * 0.3
}

/* Slides. Each gives its words and `form`, which says where card i is at t seconds.
   `a` is the free area next to the text: middle x and y, width w, height h. */

function packsSlide(s) {
  if (!s.packs) return null
  const n = Math.min(s.packs, MAX)
  return {
    tier: 'Common', wide: true, big: s.packs, rest: s.packs === 1 ? 'pack opened' : 'packs opened',
    quip: message('packs', s.packs),
    sub: `You own ${plural(s.cards, 'card')}, ${count(s.holos)} of them holo.`,
    n, keep: Math.min(n, 400), time: 2.2, delay: (i) => rand(i) * 0.9,
    form: (a) => {
      const portrait = scene.W < scene.H
      const inner = portrait ? scene.W * 0.72 : Math.max(scene.W * 0.36, 330)
      const outer = portrait ? scene.H * 0.95 : scene.W * 0.98
      const tilt = Math.asin(clamp((a.text / 2 + 70) / inner, 0.3, 0.93))
      const size = clamp(Math.sqrt((scene.W * scene.H * 0.5) / n), 24, 120)
      if (n < 40) {
        // Too few for a galaxy: they circle the text instead, hurrying past its sides.
        const w = Math.min(scene.W * 0.2, scene.H * 0.16, 130)
        const rx = scene.W / 2 - w * 0.8
        const ry = Math.min(a.text / 2 + w * (portrait ? 1.3 : 0.95), scene.H / 2 - w * 0.75 - 24)
        const rush = portrait ? 0.1 : 0.4
        return (i, t, o) => {
          const angle = (i / n) * TAU + 1.1 + t * 0.13 + scene.spin
          const s = Math.sin(angle)
          o.x = Math.cos(angle) * rx
          o.y = Math.sign(s) * Math.abs(s) ** rush * ry + Math.sin(t + i) * 6
          o.z = -60 - i
          o.rx = Math.sin(t * 0.9 + i) * 0.25
          o.ry = Math.sin(t * 0.7 + i * 1.7) * 0.45
          o.rz = (rand(i + 61) - 0.5) * 0.5
          o.w = w
          o.h = w * 1.4
          face(o, i)
        }
      }
      return (i, t, o) => {
        const k = Math.sqrt(rand(i + 11))
        const r = mix(inner, outer, k)
        const angle = rand(i + 21) * TAU + t * mix(0.2, 0.07, k) + scene.spin
        o.x = Math.cos(angle) * r
        o.y = (rand(i + 31) - 0.5) * 60 + Math.sin(t * 0.8 + i) * 8
        o.z = Math.sin(angle) * r
        turn(o, tilt, 0, -0.12)
        // Cards at the front stop well short of the viewer.
        if (o.z > 0) o.z = Math.min(o.z * 0.6, scene.D * 0.5)
        flutter(o, i, t)
        o.w = size * (0.75 + rand(i + 71) * 0.6)
        o.h = o.w * 1.4
        face(o, i)
      }
    },
  }
}

function levelsSlide(s) {
  if (!s.owned) return null
  const n = Math.min(s.wall.length, MAX)
  const left = s.missing.length
  // The fewer levels owned, the larger their tiles, so even one stands out.
  const pop = 1 + 2.5 * (1 - s.owned / s.total) ** 6
  return {
    tier: 'Uncommon', big: s.owned, rest: `of ${count(s.total)} levels collected`,
    quip: message('levels', (s.owned / s.total) * 100),
    sub: !left ? '' : left === 1 ? `Only ${s.missing[0]} is missing.` : `${count(left)} to go. The hardest is ${s.missing[0]}.`,
    n, delay: (i) => (i / n) * 1.1, time: 1.4,
    form: (a) => {
      const cols = Math.ceil(Math.sqrt((n * a.w * 1.4) / a.h))
      const rows = Math.ceil(n / cols)
      const cw = (a.w * 1.04) / cols
      const ch = Math.min(cw * 1.4, a.h / rows)
      const R = a.w / 1.25
      return (i, t, o) => {
        const { tier, owned } = s.wall[i]
        const flat = ((i % cols) - (cols - 1) / 2) * cw
        const theta = flat / R
        o.x = Math.sin(theta) * R
        o.y = ((rows - 1) / 2 - Math.floor(i / cols)) * ch
        o.z = (1 - Math.cos(theta)) * R + Math.sin(flat * 0.013 + o.y * 0.011 - t * 1.7) * 13
        o.ry = -theta
        // The wall rises towards the pointer
        const d = ((scene.px - a.x - flat) ** 2 + (scene.py - a.y - o.y) ** 2) / 7000
        const lift = calm ? 0 : Math.exp(-d)
        o.z += lift * 110 + (owned ? (pop - 1) * 20 : 0)
        const sway = Math.sin(t * 0.35) * 0.16 - 0.1 + scene.spin
        turn(o, 0, sway, 0)
        o.ry += sway
        o.x += a.x
        o.y += a.y
        o.w = cw * 0.86 * (owned ? pop + lift * 0.35 : 0.5)
        o.h = ch * 0.88 * (owned ? pop + lift * 0.35 : 0.5)
        o.c = owned ? TINT[tier] : BLACK
        o.foil = owned && (tier === 'Apex' || tier === 'Mythic' || tier === 'Legendary') ? 0.9 : 0
      }
    },
  }
}

function copiesSlide(s) {
  const [first, ...others] = s.mostCopies
  if (!first || first.count < 2) return null
  const n = Math.min(first.count, 60)
  // Beyond what the column holds, the rest storm around behind it.
  const storm = Math.min(first.count - n, 1800)
  const next = others.filter((c) => c.count > 1)
  return {
    tier: 'Rare', big: first.name, rest: `is the card you own most, with ${count(first.count)} copies`,
    quip: message('copies', first.count),
    sub: next.length ? `Next up: ${next.map((c) => `${c.name} (${count(c.count)})`).join(' and ')}.` : '',
    n: n + storm, keep: n, delay: (i) => (i < n ? (i / n) * 1.1 : 0.4 + rand(i) * 1.4), time: 1.5,
    form: (a) => {
      if (n < 20) {
        // A few copies are held up like a hand of cards.
        const gap = Math.min(0.52, 2.8 / (n - 1))
        const bend = Math.min(0.1, 0.9 / (n - 1))
        const w = Math.min(a.w / (1.5 + (n - 1) * gap), (a.h * 0.62) / 1.4)
        const reach = (gap * w) / bend
        return (i, t, o) => {
          const k = i - (n - 1) / 2
          const sway = Math.sin(t * 0.8) * 0.3 + scene.spin
          o.x = Math.sin(k * bend) * reach
          o.y = (Math.cos(k * bend) - 1) * reach + Math.sin(t * 1.2 + i * 0.6) * 6
          o.z = i * 3
          turn(o, 0, sway, 0)
          o.ry = sway
          o.rz = -k * bend
          o.x += a.x
          o.y += a.y
          o.w = w
          o.h = w * 1.4
          o.tex = 1
          o.r = SLOT.one.rect
        }
      }
      const R = Math.min(a.w * 0.36, a.h * 0.5)
      // As large as possible without one turn of the column covering the next
      const w = Math.min(a.w * 0.27, a.h * 0.26, Math.sqrt((TAU * R * a.h * 0.8) / (1.62 * (n - 1))))
      const step = (w * 1.06) / R
      return (i, t, o) => {
        if (i >= n) {
          const lane = rand(i + 5)
          const wide = R * (1.4 + lane * 0.5)
          const around = rand(i) * TAU + t * (0.9 - lane * 0.4) + scene.spin
          o.x = a.x + R * 0.2 + Math.sin(around) * wide
          o.z = Math.cos(around) * wide - wide * 1.6
          o.y = a.y + (((rand(i + 15) + t * 0.03) % 1) - 0.5) * a.h * (scene.W < scene.H ? 1 : 1.5)
          flutter(o, i, t)
          o.w = w * 0.3
          o.h = o.w * 1.4
          o.tex = 1
          o.r = SLOT.one.rect
          return
        }
        const angle = i * step + t * 0.4 + scene.spin
        o.x = Math.sin(angle) * R
        o.z = Math.cos(angle) * R
        o.y = (0.5 - i / (n - 1)) * (a.h - w * 1.6) + Math.sin(t + i * 0.4) * 5
        o.ry = angle
        turn(o, 0.14, 0, 0.1)
        o.rx = 0.14
        o.x += a.x
        o.y += a.y
        o.z -= R * 0.35
        o.w = w
        o.h = w * 1.4
        o.tex = 1
        o.r = SLOT.one.rect
      }
    },
  }
}

function tradesSlide(s) {
  const { count: total, declined, declinedByMe, players, top, days, busiest } = s.trades
  if (!total) return null
  // Past ten weeks a tile stands for a week, so the calendar still fits.
  const weekly = days.length > 70
  const rows = weekly ? 4 : 7
  const shift = weekly ? 0 : new Date(days[0].day).getDay()
  const tiles = []
  days.forEach((d, i) => {
    const at = weekly ? Math.floor(i / 7) : i
    tiles[at] = (tiles[at] ?? 0) + d.count
  })
  const base = tiles.length
  const cols = Math.ceil((shift + base) / rows)
  // One short column only takes the rows it uses.
  const [first, last] = cols === 1 ? [shift, shift + base - 1] : [0, rows - 1]
  // Very tall towers are thinned out: each card then stands for several trades.
  const share = Math.ceil(Math.max(...tiles) / 40)
  const list = tiles.flatMap((n, i) => Array.from({ length: Math.ceil(n / share) }, (_, k) => ({ i, k })))
  const tallest = Math.ceil(Math.max(...tiles) / share)
  const n = base + list.length
  const most = total > 1 && `${count(busiest.count)} of them on ${shortDate(busiest.day)}${players > 1 && top[1] > 1 ? `, ${count(top[1])} with ${top[0]}` : ''}.`
  const no = [declinedByMe && `declined ${plural(declinedByMe, 'offer')}`, declined > declinedByMe && `got declined ${plural(declined - declinedByMe, 'time')}`].filter(Boolean)
  return {
    tier: 'Epic', big: total, rest: `${total === 1 ? 'trade' : 'trades'} with ${plural(players, 'player')}`,
    quip: message('trades', total),
    sub: [most, no.length && `You ${no.join(' and ')}.`].filter(Boolean).join(' '),
    n, delay: (i) => (i < base ? (i / base) * 0.5 : 0.5 + (list[i - base].i / base) * 1.2 + list[i - base].k * 0.02), time: 1.1,
    form: (a) => {
      const down = last - first + 1
      const cell = Math.min(a.w / (cols * 0.98 + down * 0.6), a.h / (cols * 0.42 + down * 0.5), a.w * 0.36)
      const thick = Math.min(cell * 0.12, (a.h * 0.42) / tallest)
      return (i, t, o) => {
        const tile = i < base
        const { i: day, k } = tile ? { i, k: -1 } : list[i - base]
        const at = shift + day
        const yaw = -0.62 + Math.sin(t * 0.3) * 0.12 + scene.spin
        o.x = (Math.floor(at / rows) - (cols - 1) / 2) * cell
        o.y = ((first + last) / 2 - (at % rows)) * cell
        o.z = (k + 1) * thick
        turn(o, -1.02, 0, yaw)
        o.rx = -1.02
        o.rz = yaw + (tile ? 0 : (rand(i) - 0.5) * 0.14)
        o.x += a.x
        o.y += a.y - tallest * thick * 0.3
        o.w = cell * (tile ? 0.92 : 0.66)
        o.h = cell * 0.92
        if (tile) o.c = BLACK
        else face(o, i)
      }
    },
  }
}

function duelsSlide(s) {
  const { matches, wins, losses, botWins } = s.duels
  if (!matches.length) return null
  // The running score as a line of cards. Long histories are grouped, several duels to a card.
  const n = Math.min(matches.length, 48)
  // The more duels, the wider the line: extra rows of the same steps behind it.
  const lanes = clamp(Math.floor(matches.length / 120), 1, 12)
  let score = 0
  const steps = Array.from({ length: n }, (_, i) => {
    const before = score
    for (const won of matches.slice(Math.floor((i * matches.length) / n), Math.floor(((i + 1) * matches.length) / n))) score += won ? 1 : -1
    return { score, up: score > before || (score === before && i % 2 === 0) }
  })
  const high = Math.max(...steps.map((p) => p.score))
  const low = Math.min(...steps.map((p) => p.score))
  return {
    tier: 'Legendary', big: `${count(wins)}–${count(losses)}`, rest: 'against other players in duels',
    quip: message('duels', matches.length),
    sub: [
      matches.length > 1 && `You won ${Math.round((wins / matches.length) * 100)}%.`,
      botWins && `The bot lost ${plural(botWins, 'time')}.`,
    ].filter(Boolean).join(' '),
    n: n * lanes, delay: (i) => ((i % n) / n) * 1.5 + Math.floor(i / n) * 0.05, time: 1.2,
    form: (a) => {
      const gap = n < 12 ? 0.7 : 0.27
      const w = Math.min((a.h * 0.6) / 1.4, a.w * 0.55, (a.w * 0.88) / (1 + (n - 1) * gap))
      const h = w * 1.4
      const dx = w * gap
      const dy = Math.min(h * 0.45, (a.h * (lanes > 1 ? 0.7 : 0.88) - h) / Math.max(high - low, 1))
      return (card, t, o) => {
        const i = card % n
        const lane = Math.floor(card / n)
        const { score: at, up } = steps[i]
        const sway = -0.38 + Math.sin(t * 0.5) * 0.14 + scene.spin
        o.x = (i - (n - 1) / 2) * dx
        o.y = (at - (high + low) / 2) * dy
        // A ripple runs along the line, as if replaying the season.
        const d = calm ? 9 : (i - (((t - 2.5) / 4) % 1.4) * n + lane * 1.5) / Math.max(n * 0.09, 1)
        const ripple = t > 2.5 ? Math.exp(-d * d) : 0
        o.y += ripple * h * 0.12
        o.z = i * 1.5 - lane * w * 1.1
        o.y += (lane - (lanes - 1) / 2) * h * 0.2
        turn(o, 0, sway * 0.5, 0)
        // All cards stay parallel, so neighbours overlap cleanly.
        o.ry = sway + (up ? 0 : Math.PI)
        o.x += a.x
        o.y += a.y
        o.w = w * (1 + ripple * 0.12)
        o.h = h * (1 + ripple * 0.12)
        face(o, card)
        if (!up) o.foil = 0
      }
    },
  }
}

function drySlide(s) {
  const { best, ongoing, end } = s.dry
  if (best < 2) return null
  const n = Math.min(best, 44)
  const step = Math.min(0.2, 3.4 / n)
  const LEAD = 1.3
  return {
    tier: 'Mythic', big: best, rest: 'packs in a row without a Rare or better',
    quip: message('dry', best),
    sub: ongoing ? 'And it’s still going.' : end ? `${fullName(end)} ended it.` : '',
    // The number follows the packs as they come out.
    text: (t) => count(Math.round(clamp((t - LEAD) / (step * n)) * best)),
    n: n + (ongoing ? 0 : 1), delay: (i) => rand(i) * 0.25, time: 1,
    form: (a) => {
      const min = Math.min(a.w, a.h)
      const h = min * 0.4
      const small = Math.min(min * 0.24, (min * 4.4) / n)
      return (i, t, o) => {
        const hero = i === n
        const p = hero ? clamp((t - LEAD - n * step - 0.25) / 1.1) : clamp((t - LEAD - i * step) / 0.8)
        const e = smooth(outCubic(p))
        const angle = (i / n) * TAU + t * 0.12 + scene.spin
        const bob = Math.sin(t * 1.3 + (i / n) * TAU * 3) * 5
        // From the pile in the middle, out into a ring; the card that ended it stays as the prize.
        const x = hero ? 0 : Math.cos(angle) * min * 0.41
        const y = hero ? 0 : Math.sin(angle) * min * 0.41
        const deck = hero ? -n - 1 : -i
        // The whole wheel leans back and sways, so it reads as a solid thing.
        const leanX = -0.2 + Math.sin(t * 0.5) * 0.06
        const leanY = Math.sin(t * 0.6) * 0.18
        o.x = mix(0, x, e)
        o.y = mix(deck * 1.2, y + bob, e)
        o.z = mix(deck * 4, hero ? 60 : i * 3, e) + Math.sin(e * Math.PI) * 260
        turn(o, leanX * e, leanY * e, 0)
        o.x += a.x
        o.y += a.y
        o.rx = mix(-0.25, hero ? 0 : leanX, e)
        o.ry = hero ? mix(Math.PI, TAU * 2 + Math.sin(t * 0.9) * 0.35, e) : leanY * e
        o.rz = hero ? 0 : mix((rand(i) - 0.5) * 0.08, angle - Math.PI / 2, e)
        o.h = mix(h, hero ? h * 1.15 : small, e)
        o.w = o.h / 1.4
        o.tex = RAISED
        o.r = SLOT[end ? 'end' : 'Rare'].rect
        o.foil = end && !end.holo ? 0 : 1
        if (hero) return
        o.w = (o.h * 460) / 692
        o.tex = 3
        o.r = SLOT.pack.rect
        o.foil = 0.35
      }
    },
  }
}

function rarestSlide(s) {
  const card = s.rarest
  if (!card) return null
  const ring = Math.min(s.cards - 1, 200)
  return {
    tier: 'Apex', big: fullName(card), rest: `is your ${s.rarestIs}${card.rank ? `, number ${count(card.rank)} on the list` : ''}`,
    quip: message('rarest', Math.max(TIERS.indexOf(card.tier), 0)),
    // One in ten copies is holo, the same odds the game lists on its level pages.
    sub: card.p ? `About 1 in ${count(Math.round((card.holo ? 10 : 1) / card.p))} cards.` : '',
    n: 1 + ring, delay: (i) => (i ? rand(i) * 0.8 : 0.1), time: 1.7,
    form: (a) => {
      const h = Math.min(a.h * 0.92, a.w * 1.05)
      return (i, t, o) => {
        if (!i) {
          const settle = 1 - outCubic(clamp(t / 2.6))
          o.x = a.x
          o.y = a.y + Math.sin(t * 1.1) * 8
          o.z = 90
          o.rx = Math.sin(t * 0.8) * 0.1 - scene.my * 0.35
          o.ry = Math.sin(t * 0.6) * 0.32 + scene.mx * 0.5 + scene.spin + settle * TAU * 2
          o.h = h
          o.w = h / 1.4
          o.tex = 1
          o.r = SLOT.two.rect
          o.foil = card.holo ? 1 : 0
          return
        }
        const lane = i % 3
        const angle = rand(i) * TAU + t * (0.22 - lane * 0.04) + scene.spin * 0.4
        const R = Math.min(h * (0.6 + lane * 0.07 + rand(i + 5) * 0.06), a.w * (0.52 + rand(i + 5) * 0.06))
        o.x = Math.cos(angle) * R
        o.z = Math.sin(angle) * R
        o.y = (rand(i + 15) - 0.5) * h * 0.1
        turn(o, 0.95 + lane * 0.12, 0, lane * 0.5 - 0.6)
        o.z -= R * 1.1 // always behind the big card
        o.x += a.x
        o.y += a.y
        flutter(o, i, t)
        o.w = clamp(h * 0.08, 16, 44)
        o.h = o.w * 1.4
        face(o, i)
      }
    },
  }
}

function shareSlide(s) {
  return {
    tier: 'Limited', share: true, big: s.username, rest: 'that was your 2026',
    quip: message('share', s.cards),
    n: 130, time: 1.8,
    form: () => (i, t, o) => {
      // Slow rain of the player's cards, always behind the poster and the text
      const depth = 1500 + rand(i + 2) * 900
      const span = scene.H * (1 + depth / scene.D) + 200
      o.x = (rand(i) - 0.5) * scene.W * (1.1 + depth / scene.D)
      o.y = span / 2 - ((rand(i + 4) * span + t * (30 + rand(i + 6) * 45)) % span)
      o.z = -depth
      flutter(o, i, t)
      o.w = 100
      o.h = 140
      face(o, i)
    },
  }
}

const SLIDES = [packsSlide, levelsSlide, copiesSlide, tradesSlide, duelsSlide, drySlide, rarestSlide, shareSlide]

/* Start screen: the pack, one piece until its top tears off */

let hover = 0
let tearAt = Infinity
const clock = () => performance.now() / 1000
const MOVE = 0.8 // seconds the pack takes to reach the middle before it tears, same as .center in style.css
function packArea() {
  const a = area($('pack'))
  const k = smooth(clamp((clock() - tearAt) / MOVE + 1))
  const h = Math.min(scene.H * 0.68, scene.W * 1.1)
  return { x: mix(a.x, 0, k), y: mix(a.y, 0, k), w: mix(a.w, (h * 460) / 692, k), h: mix(a.h, h, k) }
}
const packLook = () => ({
  n: 46, time: 1.2, fog: rgb(HOME),
  form(i, t, o) {
    const a = packArea()
    const tear = clock() - tearAt
    if (i > 1) {
      // A few cards circle the pack, and are pulled in just before it opens
      const pull = 1 - smooth(clamp((tear + 0.2) / 0.6))
      const angle = (i / 44) * TAU + t * 0.16
      const R = a.h * (0.42 + rand(i) * 0.1) * pull
      o.x = Math.cos(angle) * R
      o.z = Math.sin(angle) * R
      o.y = (rand(i + 3) - 0.5) * 70
      turn(o, 0.9, 0, -0.2)
      o.x += a.x
      o.y += a.y
      flutter(o, i, t)
      o.w = a.h * 0.075 * pull
      o.h = o.w * 1.4
      const card = samples[i - 2]
      o.tex = card ? 0 : 1
      o.r = card ? RECTS[i - 2] : SLOT[Object.keys(INK)[i % 7]].rect
      o.foil = card?.holo ? 1 : 0
      return
    }
    const whole = tear < 0
    if (whole && i) return
    const shake = tear > 0 && tear < 0.6 ? Math.sin(tear * 60) * 0.05 * (tear / 0.6) : 0
    const h = a.h * (1 + hover * 0.06)
    const rx = Math.sin(t * 0.8) * 0.07 - scene.my * 0.3
    const ry = Math.sin(t * 0.6) * 0.28 + scene.mx * 0.4
    const rz = -0.07 + shake
    const top = i === 1
    o.w = (h * 460) / 692
    o.h = h * (whole ? 1 : top ? PACK_CUT : 1 - PACK_CUT)
    o.x = 0
    o.y = top ? h / 2 - o.h / 2 : -h / 2 + o.h / 2
    o.z = 0
    turn(o, rx, ry, rz)
    o.rx = rx
    o.ry = ry
    o.rz = rz
    const off = clamp((tear - 0.55) / 0.55)
    if (top && off) {
      o.x += off * a.h * 0.7
      o.y += Math.sin(off * 2.4) * a.h * 0.5
      o.z += off * 300
      o.rz -= off * 3
      o.ry += off * 4
    }
    o.x += a.x
    o.y += a.y + Math.sin(t) * 7
    o.tex = 3
    o.foil = 0.35
    o.r = whole ? SLOT.pack.rect : PACK_RECT[+top]
  },
})
const PACK_RECT = [packRect(SLOT.pack.rect, false), packRect(SLOT.pack.rect, true)]

/* Showing slides */

let stats = null
let slides = []
let index, current

function area(node) {
  const r = node.getBoundingClientRect()
  return { x: r.left + r.width / 2 - scene.W / 2, y: scene.H / 2 - r.top - r.height / 2, w: r.width, h: r.height }
}

const ruler = document.createElement('canvas').getContext('2d')
// Width of the longest word in em, so the big line fits its column exactly.
function widestWord(str) {
  ruler.font = DISPLAY(100)
  return Math.max(...str.split(/\s+/).map((w) => ruler.measureText(w).width)) / 100
}

function paintBackground(color, back) {
  const old = $('bg').lastElementChild
  const layer = el('div', { className: color === HOME ? 'home' : '' })
  layer.style.setProperty('--c', color)
  $('bg').append(layer)
  // A card opens in the middle and grows into the next colour.
  const wipe = layer.animate(
    back
      ? [{ clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }]
      : [
          { clipPath: 'inset(50% 50% round 20px)', easing: 'cubic-bezier(.16, 1, .3, 1)' },
          { clipPath: 'inset(24% 38% round 20px)', offset: 0.4, easing: 'cubic-bezier(.7, 0, .2, 1)' },
          { clipPath: 'inset(0% 0% round 0px)' },
        ],
    { duration: calm || !old ? 0 : back ? 500 : 800, easing: back ? 'cubic-bezier(.7, 0, .2, 1)' : 'linear' },
  )
  wipe.onfinish = () => {
    while ($('bg').firstElementChild !== layer && layer.isConnected) $('bg').firstElementChild.remove()
  }
}

function layout() {
  if (!current) return
  const { node, slide } = current
  if (slide.wide) current.look.box = { ...area(node.querySelector('.text')), text: node.querySelector('.text').offsetHeight }
  else current.look.box = area(node.querySelector('.visual'))
  current.look.form = slide.form(current.look.box)
  if (scene.ok) placeWords(node.querySelector('.big'))
}

function go(i) {
  if (i < 0) return close()
  if (i >= slides.length || i === index) return
  const back = i < index
  index = i
  const slide = slides[i]
  const number = typeof slide.big === 'number'
  const final = number ? count(slide.big) : slide.big
  const big = el('span', { className: 'big', textContent: final })
  big.style.setProperty('--em', widestWord(final))
  if (!/\s/.test(final)) big.style.whiteSpace = 'nowrap'
  const text = el('div', { className: 'text' }, el('h2', {}, big, ' ', el('span', { className: 'rest', textContent: slide.rest })))
  text.append(el('p', { className: 'quip', textContent: slide.quip }))
  if (slide.sub) text.append(el('p', { className: 'sub', textContent: slide.sub }))
  const visual = el('div', { className: 'visual' })
  const node = el('section', { className: `slide${slide.wide ? ' wide' : ''}${slide.share ? ' share' : ''}` }, visual, text)
  if (!slide.share) node.append(visual)
  if (slide.wide || slide.share) node.prepend(visual)
  else node.prepend(text)
  if (slide.share) poster(visual, text)

  current?.node.remove()
  $('stage').append(node)
  appear(text.querySelector('.rest'), 650)
  appear(text.querySelector('.quip'), 900)
  if (slide.sub) appear(text.querySelector('.sub'), 1100)

  // Each slide is judged on its own, once its opening rush is over.
  Object.assign(pace, { ms: 16, since: performance.now() + 1000 })
  const look = { n: slide.n, keep: slide.keep, delay: slide.delay, time: slide.time, fog: rgb(INK[slide.tier]) }
  current = { node, slide, look }
  layout()
  const now = clock()
  words.on = true
  words.at = now + (calm ? 0 : 0.3)
  words.text = slide.text ? (t) => slide.text(t + 0.3)
    : number ? (t) => count(Math.round(slide.big * (1 - (1 - clamp((t - 0.1) / 1.6)) ** 4)))
    : () => final
  show(look, now)
  paintBackground(INK[slide.tier], back)

  ;[...$('ladder').children].forEach((b, n) => {
    b.className = n <= i ? 'done' : ''
    b.setAttribute('aria-current', n === i)
  })
  $('back').textContent = i ? 'Back' : 'Close'
  $('next').hidden = i === slides.length - 1
  $('live').textContent = [final, slide.rest + '.', slide.quip, slide.sub].filter(Boolean).join(' ')
}

function close() {
  current?.node.remove()
  current = index = undefined
  stats = null
  tearAt = Infinity
  loadSamples()
  words.on = false
  $('story').hidden = true
  $('start').hidden = false
  $('start').classList.remove('leaving')
  show(packLook(), clock())
  paintBackground(HOME, true)
  $('dive').focus()
}

/* Last slide: the image to share */

function poster(visual, text) {
  const s = stats
  const canvas = el('canvas', { width: 1080, height: 1350 })
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', `${s.username}’s EDG Wrapped 2026: ${s.top ? `top ${showPercent(s.top)}% of collectors, ` : ''}${count(s.packs)} packs, ${count(s.cards)} cards, ${s.owned} of ${s.total} levels.`)
  const frame = el('div', { className: 'poster' }, canvas)
  visual.append(frame)
  if (!calm) {
    frame.animate(
      [{ transform: 'translateY(120vh) rotateY(-540deg) rotateZ(-20deg)' }, { transform: 'rotateY(0deg)' }],
      { duration: 1700, delay: 250, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' },
    )
  }
  const status = el('p', { className: 'status', role: 'status' })
  const actions = el('div', { className: 'actions' })
  text.append(actions, status)
  const say = (msg) => (status.textContent = msg)

  // Buttons appear once the image exists, so each one works on the first click.
  drawShare(canvas, s)
    .then(() => new Promise((resolve) => canvas.toBlob(resolve, 'image/png')))
    .then((blob) => {
      const file = new File([blob], `edg-wrapped-2026-${s.username.replace(/[^\w-]+/g, '_')}.png`, { type: 'image/png' })
      const add = (label, onclick, ghost) => actions.append(el('button', { type: 'button', className: ghost ? 'btn ghost' : 'btn', textContent: label, onclick }))
      if (!frame.isConnected) return
      add('Save image', () => {
        const url = URL.createObjectURL(file)
        el('a', { href: url, download: file.name }).click()
        setTimeout(() => URL.revokeObjectURL(url), 10000)
        say('Image saved.')
      })
      // One more button: phones share the image and link together, computers copy the image.
      const post = { files: [file], text: `My EDG Wrapped 2026${PAGE_URL && `. Get yours: ${PAGE_URL}`}` }
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(post)) {
        add('Share', () => navigator.share(post).catch((e) => {
          if (e.name !== 'AbortError') say('Sharing didn’t work. Use “Save image” instead.')
        }), true)
      } else if (navigator.clipboard?.write && window.ClipboardItem) {
        const copyLink = () => navigator.clipboard.writeText(PAGE_URL).then(() => say('Link copied.'), () => say(PAGE_URL))
        add('Copy image', async () => {
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
            say('Image copied. ')
            if (PAGE_URL) status.append(el('button', { type: 'button', className: 'link', textContent: 'Copy the link too', onclick: copyLink }))
          } catch {
            say('Your browser blocked copying. Use “Save image” instead.')
          }
        }, true)
      }
      layout()
    })
    .catch(() => say('The card image couldn’t be made. Take a screenshot instead.'))
}

/* Opening a file */

let loaded = null // the opened file's numbers, waiting for "Dive in"
async function openFile(file) {
  if (!file || stats) return
  $('error').textContent = ''
  let next
  try {
    let data
    try {
      data = JSON.parse(await file.text())
    } catch {
      throw new Error('That file couldn’t be read as JSON. Use the file from “Download my data” in the game’s Settings.')
    }
    next = buildStats(data, LEVELS, RANKS)
  } catch (e) {
    $('error').textContent = e.message
    return
  }
  if (stats) return // dived in while this file was still being read
  loaded = next
  showLoaded()
}

// The old buttons shrink away, the name and "Dive in" pop up in their place, and the pack jumps.
async function showLoaded() {
  const still = [...document.querySelectorAll('.start-text > h1, .start-text > .fine')]
  const steps = document.querySelector('.steps')
  if (!calm) await steps.animate([{}, { opacity: 0, transform: 'scale(.85)' }], { duration: 160, easing: 'ease-in' }).finished
  const before = still.map((node) => node.getBoundingClientRect().top)
  $('loaded').replaceChildren(el('strong', { textContent: loaded.username }), ' loaded')
  $('get').hidden = true
  $('dive').hidden = false
  $('pick').textContent = 'Other file'
  $('dive').focus()
  if (calm) return
  // The rest of the page glides to its new place instead of jumping.
  still.forEach((node, i) => node.animate([{ transform: `translateY(${before[i] - node.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.16, 1, .3, 1)' }))
  const pop = (node, delay) => node.animate([{ opacity: 0, transform: 'translateY(26px) scale(.6)' }, { opacity: 1, transform: 'none' }], { delay, duration: 550, easing: 'cubic-bezier(.3, 1.7, .5, 1)', fill: 'backwards' })
  pop($('loaded'), 0)
  pop($('dive'), 130)
  pop($('pick'), 220)
  $('dive').animate([{ boxShadow: '0 0 0 0 rgb(255 213 74 / .8)' }, { boxShadow: '0 0 0 26px rgb(255 213 74 / 0)' }], { delay: 600, duration: 900, iterations: 3, easing: 'ease-out' })
  hover = 2.5
}

async function dive() {
  if (stats) return
  stats = loaded
  const opened = !calm && scene.ok && new Promise((resolve) => setTimeout(resolve, MOVE * 1000 + 900))
  loadFaces(stats, opened)
  slides = SLIDES.map((build) => build(stats)).filter(Boolean)
  $('ladder').replaceChildren(...slides.map((_, i) => {
    const b = el('button', { type: 'button', onclick: () => go(i) })
    b.setAttribute('aria-label', `Slide ${i + 1} of ${slides.length}`)
    return b
  }))
  $('start').classList.add('leaving')
  if (opened) {
    tearAt = clock() + MOVE
    $('bg').lastElementChild.classList.add('center')
    await opened
  }
  // Everything after the pack's two pieces starts tiny, inside the opening of the pack.
  const a = packArea()
  for (let i = 2; i < scene.n; i++) {
    const j = i * F
    scene.data.fill(0, j, j + F)
    scene.data[j] = a.x + (rand(i) - 0.5) * a.w * 0.6
    scene.data[j + 1] = a.y + a.h * 0.42
    scene.data[j + 16] = PLAIN
  }
  $('story').hidden = false
  $('start').hidden = true
  go(0)
}

/* Input */

$('pick').onclick = () => $('file').click()
$('dive').onclick = dive
$('pack').onclick = () => (loaded ? dive() : $('file').click())
$('file').onchange = (e) => {
  openFile(e.target.files[0])
  e.target.value = ''
}
let dragging = false
addEventListener('dragover', (e) => {
  e.preventDefault()
  dragging = true
})
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) dragging = false
})
addEventListener('drop', (e) => {
  e.preventDefault()
  dragging = false
  openFile(e.dataTransfer.files[0])
})
$('back').onclick = () => go(index - 1)
$('next').onclick = () => go(index + 1)
addEventListener('keydown', (e) => {
  if (index === undefined || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'ArrowRight' || (e.key === ' ' && e.target.tagName !== 'BUTTON')) go(index + 1)
  else if (e.key === 'ArrowLeft' && index) go(index - 1)
})

let mx = 0
let my = 0
addEventListener('pointermove', (e) => {
  mx = (e.clientX / scene.W) * 2 - 1
  my = 1 - (e.clientY / scene.H) * 2
  if (scene.drag) {
    scene.spinV = e.movementX * 0.006
  }
})
// Mouse: drag to spin the cards. Touch: swipe to change slide.
$('stage').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && !calm) scene.drag = true
})
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => (scene.drag = false))
let touch
$('stage').addEventListener('touchstart', (e) => (touch = e.touches[0]), { passive: true })
$('stage').addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - touch.clientX
  const dy = e.changedTouches[0].clientY - touch.clientY
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return
  if (dx < 0) go(index + 1)
  else if (index) go(index - 1)
})
addEventListener('resize', () => {
  resizeScene()
  layout()
})

// Slow devices get fewer loose cards. A slide's `keep` is how many it can't do without.
const pace = { last: 0, ms: 16, since: 2000, goal: MAX, limit: MAX }
function keepPace() {
  const now = performance.now()
  const ms = now - pace.last
  pace.last = now
  if (ms > 250) return // a one-off hitch or a hidden tab
  pace.ms = mix(pace.ms, Math.min(ms, 60), 0.05)
  if (pace.ms > 22 && pace.goal > 1250 && now - pace.since > 1500) {
    pace.goal /= 2
    pace.since = now
  }
  pace.limit = mix(pace.limit, pace.goal, 0.05)
  scene.n = Math.max(Math.ceil(pace.limit), scene.look.keep ?? scene.look.n)
}

function frame() {
  keepPace()
  if (!calm) {
    scene.mx = mix(scene.mx, mx, 0.07)
    scene.my = mix(scene.my, my, 0.07)
    scene.px = (scene.mx * scene.W) / 2
    scene.py = (scene.my * scene.H) / 2
    hover = mix(hover, dragging || $('pack').matches(':hover') ? 1 : 0, 0.12)
    const p = document.querySelector('.poster')
    if (p) {
      p.style.setProperty('--ry', scene.mx * 13 + 'deg')
      p.style.setProperty('--rx', scene.my * 9 + 'deg')
      p.style.setProperty('--mx', 50 + scene.mx * 60 + '%')
    }
  }
  render(clock())
  if (scene.drag) scene.spinV *= 0.8
  requestAnimationFrame(frame)
}

resizeScene()
const drawBlanks = () => {
  for (const tier of Object.keys(INK).slice(0, 7)) drawSlot(tier, (...a) => drawFace(...a, { tier }, null))
}
drawSlot('back', drawBack)
drawBlanks()
loadImage(PACK_ART).then((img) => drawSlot('pack', (c, ...a) => c.drawImage(img, ...a)))
loadImage(DEMON_ART).then((img) => {
  drawSlot('back', (...a) => drawBack(...a, img))
  blank.getContext('2d').drawImage(img, 80, 18, 160, 144)
  drawBlanks()
  if (stats) loadFaces(stats)
})
// Until the web fonts arrive, cards and big text use a fallback.
const fonts = Promise.all([document.fonts.load(DISPLAY(80)), document.fonts.load(GAME(20))]).then(() => {
  drawBlanks()
  if (current) layout()
}).catch(() => {})
loadSamples()
paintBackground(HOME)
show(packLook(), clock())
requestAnimationFrame(frame)
