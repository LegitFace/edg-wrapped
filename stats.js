const YEAR = 2026
const TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Apex']

// What share of all players is at least this high on the leaderboard, in percent. Null for the lower half.
function topPercent(score, { players, scores }) {
  const i = scores.findIndex(([, s]) => s <= score)
  if (i < 0) return null
  const [low, lowScore] = scores[i]
  const [high, highScore] = scores[i - 1] ?? scores[i]
  const t = highScore > lowScore ? (score - lowScore) / (highScore - lowScore) : 0
  const percent = ((low + (high - low) * t) * 100) / players
  return percent > 50 ? null : percent
}
const showPercent = (p) => (p >= 10 ? Math.round(p) : p >= 0.1 ? Math.round(p * 10) / 10 : Math.max(0.01, Math.round(p * 100) / 100))

// Finds the packs of the longest streak without a Rare in the pack history, and the pack that ended it.
// The game only saves what was inside recent packs, so an older streak can't be found: then this is null.
function findStreak(openings, levels, best, ongoing) {
  const packs = openings.filter((p) => Array.isArray(p?.result) && p.result.length).sort((a, b) => a.id - b.id)
  if (best < 2 || packs.length < best) return null
  if (ongoing) return { packs: packs.slice(-best), end: null }
  const lowestRare = Math.max(...Object.values(levels).filter((l) => l.active && l.tier === 'Rare').map((l) => l.rank))
  // Levels change places over time. One that is only just Rare now may have been Uncommon when it was pulled,
  // so the border moves up a little until the longest streak is as long as the game says it was.
  for (let moved = 0; moved <= 20; moved++) {
    const isRare = (c) => {
      const l = levels[c?.level]
      return l && l.tier !== 'Common' && l.tier !== 'Uncommon' && !(l.tier === 'Rare' && l.rank > lowestRare - moved)
    }
    let start = 0
    let longest = [0, 0]
    packs.forEach((p, i) => {
      if (!p.result.some(isRare)) return
      if (i - start > longest[1] - longest[0]) longest = [start, i]
      start = i + 1
    })
    if (longest[1] - longest[0] === best) return { packs: packs.slice(...longest), end: packs[longest[1]] }
  }
  return null
}

// Turns a "Download my data" export into the numbers the slides show.
function buildStats(data, levels, ranks) {
  if (typeof data?.account?.username !== 'string' || !data.account.username.trim() || !Array.isArray(data.cards)) {
    throw new Error('That JSON file isn’t a Demon Gacha export. In the game, open Settings and choose “Download my data”.')
  }
  const list = (v) => (Array.isArray(v) ? v : [])
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0)
  const inYear = (t) => new Date(t).getFullYear() === YEAR
  const me = data.account
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : null)
  const nameColor = hex(me.profile?.name?.color) ?? hex(me.avatar?.color) ?? '#a855f7'

  // shortcut: levels added after levels.js was saved have no tier or art, rerun update-levels.mjs
  const cards = list(data.cards)
    .filter((c) => num(c?.count))
    .map((c) => ({
      name: String(c.level_name),
      rank: null,
      tier: null,
      value: 0,
      p: 0,
      active: false,
      yt: '',
      ...levels[c.level],
      id: c.level,
      holo: !!c.holo,
      count: c.count,
    }))
  const sum = (rows) => rows.reduce((n, c) => n + c.count, 0)

  const active = Object.entries(levels).filter(([, l]) => l.active)
  const ownedIds = new Set(cards.map((c) => c.id))
  const wall = active.map(([id, l]) => ({ rank: l.rank, tier: l.tier, owned: ownedIds.has(id) })).sort((a, b) => a.rank - b.rank)
  const tiers = TIERS.map((tier) => {
    const all = active.filter(([, l]) => l.tier === tier)
    return { tier, total: all.length, owned: all.filter(([id]) => ownedIds.has(id)).length }
  })

  const copies = new Map()
  for (const c of cards) copies.set(c.id, { ...c, holo: c.holo || !!copies.get(c.id)?.holo, count: c.count + (copies.get(c.id)?.count ?? 0) })
  const mostCopies = [...copies.values()].sort((a, b) => b.count - a.count).slice(0, 3)
  const gallery = [...copies.values()].filter((c) => c.yt).sort((a, b) => b.value - a.value)
  const rarest = [...cards].sort((a, b) => b.value - a.value || b.holo - a.holo)[0] ?? null

  const trades = list(data.trades).filter((t) => t?.status === 'completed' && inYear(t.resolved_at))
  const partners = new Map()
  const perDay = new Map()
  for (const t of trades) {
    const partner = String(t.from_username === me.username ? t.to_username : t.from_username)
    partners.set(partner, (partners.get(partner) ?? 0) + 1)
    const day = new Date(t.resolved_at).setHours(0, 0, 0, 0)
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
  }
  const days = []
  if (perDay.size) {
    const last = Math.max(...perDay.keys())
    for (const d = new Date(Math.min(...perDay.keys())); d <= last; d.setDate(d.getDate() + 1)) {
      d.setHours(0, 0, 0, 0) // some countries change their clocks at midnight, which shifts the hour
      days.push({ day: +d, count: perDay.get(+d) ?? 0 })
    }
  }

  const duels = list(data.duels)
    .filter((d) => d?.status === 'done' && inYear(d.created_at))
    .sort((a, b) => a.created_at - b.created_at)
  const matches = duels.filter((d) => !d.bot && d.you_won != null).map((d) => !!d.you_won)

  const dryBest = num(me.dry_best)
  const dryOngoing = dryBest > 0 && me.dry_streak === me.dry_best
  const streak = findStreak(list(data.packOpenings), levels, dryBest, dryOngoing)
  const isLow = (c) => c.tier === 'Common' || c.tier === 'Uncommon'
  const inPack = (p) => p.result
    .map((c) => ({ name: '', rank: null, tier: null, value: 0, yt: '', ...levels[c?.level], holo: !!c?.holo }))
    .sort((a, b) => b.value - a.value)
  const lows = [...copies.values()].filter((c) => c.yt && isLow(c))

  return {
    username: me.username,
    // Only Discord's image server, so a doctored file can't point the page anywhere else.
    avatar: /^https:\/\/cdn\.discordapp\.com\/[^?#]+/.exec(me.avatar_url)?.[0] ?? null,
    colors: [nameColor, hex(me.profile?.name?.color2) ?? nameColor],
    theme: hex(me.profile?.theme),
    since: num(me.created_at) || null,
    clan: typeof data.clan?.tag === 'string' ? data.clan.tag : null,
    top: ranks && num(me.lb_score) ? topPercent(me.lb_score, ranks) : null,
    exportedAt: Date.parse(data.exportedAt) || Date.now(),
    packs: num(me.packs_opened),
    cards: sum(cards),
    holos: sum(cards.filter((c) => c.holo)),
    owned: tiers.reduce((n, t) => n + t.owned, 0),
    total: active.length,
    missing: active.filter(([id]) => !ownedIds.has(id)).map(([, l]) => l.name),
    tiers,
    mostCopies,
    gallery,
    wall,
    rarest,
    dry: {
      best: dryBest,
      ongoing: dryOngoing,
      // One card per pack, its best that isn't Rare today. When the packs aren't in the file, the player's own low cards stand in.
      cards: streak ? streak.packs.slice(-44).map((p) => inPack(p).find(isLow)).filter(Boolean) : lows.filter((_, i) => i % Math.ceil(lows.length / 44) === 0),
      end: streak?.end ? inPack(streak.end)[0] : null,
    },
    trades: {
      count: trades.length,
      players: partners.size,
      top: [...partners].sort((a, b) => b[1] - a[1])[0] ?? null,
      days,
      busiest: days.reduce((best, d) => (d.count > (best?.count ?? 0) ? d : best), null),
    },
    duels: {
      matches,
      wins: matches.filter(Boolean).length,
      losses: matches.filter((w) => !w).length,
      botWins: duels.filter((d) => d.bot && d.you_won).length,
    },
  }
}

if (typeof module !== 'undefined') module.exports = { buildStats, topPercent, showPercent }
