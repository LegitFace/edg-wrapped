// Run: node stats.test.js
process.env.TZ = 'America/Santiago' // changes its clocks at midnight, on 6 September 2026
const assert = require('node:assert/strict')
const { buildStats, topPercent, showPercent } = require('./stats.js')
const { MESSAGES, message } = require('./messages.js')

const level = (name, rank, tier, value, active = true) => ({ name, rank, tier, value, active, p: 0.1, yt: 'x' })
const levels = {
  a: level('Top', 1, 'Apex', 10000),
  b: level('Low', 2, 'Common', 10),
  c: level('Gone', 3, 'Limited', 0, false),
  d: level('Unowned', 4, 'Common', 9),
}
const at = (m, d, y = 2026) => new Date(y, m - 1, d, 12).getTime()
const trade = (from, to, t, status = 'completed') => ({ from_username: from, to_username: to, status, resolved_at: t })

const s = buildStats(
  {
    exportedAt: '2026-12-28T12:00:00Z',
    account: { username: 'Me', packs_opened: 7, dry_best: 4, dry_streak: 4, avatar: { color: 'red;x' }, avatar_url: 'https://cdn.discordapp.com/avatars/1/a.png?size=128', profile: { theme: '#05fbff', name: { color: '#54e0ff', color2: 'url(x)' } } },
    cards: [
      { level: 'a', level_name: 'Top', holo: false, count: 1 },
      { level: 'a', level_name: 'Top', holo: true, count: 1 },
      { level: 'b', level_name: 'Low', holo: false, count: 3 },
      { level: 'b', level_name: 'Low', holo: true, count: 2 },
      { level: 'c', level_name: 'Gone', holo: false, count: 1 },
      { level: 'new', level_name: 'Brand new', holo: false, count: 1 },
    ],
    trades: [
      trade('Me', 'Ann', at(10, 30)),
      trade('Ann', 'Me', at(11, 2)),
      trade('Bob', 'Me', at(11, 2)),
      trade('Me', 'Bob', at(11, 3), 'rejected'),
      trade('Bob', 'Me', at(11, 3), 'rejected'),
      trade('Bob', 'Me', at(11, 3), 'rejected'),
      trade('Bob', 'Me', at(11, 3), 'cancelled'),
      { ...trade('Bob', 'Me', at(11, 3), 'cancelled'), from_user: 5, to_user: 9, resolved_by: 5 },
      { ...trade('Me', 'Bob', at(11, 3), 'cancelled'), from_user: 9, to_user: 5, resolved_by: 5 },
      trade('Bob', 'Me', at(1, 3, 2027), 'rejected'),
      trade('Me', 'Bob', at(1, 3, 2027)),
    ],
    duels: [
      { status: 'done', bot: 0, you_won: 0, created_at: at(11, 5) },
      { status: 'done', bot: 0, you_won: 1, created_at: at(11, 4) },
      { status: 'done', bot: 1, you_won: 1, created_at: at(11, 4) },
      { status: 'done', bot: 1, you_won: null, created_at: at(11, 4) },
      { status: 'cancelled', bot: 0, you_won: null, created_at: at(11, 4) },
    ],
  },
  levels,
)

assert.deepEqual([s.packs, s.cards, s.holos], [7, 9, 3])
assert.deepEqual([s.owned, s.total, s.missing], [2, 3, ['Unowned']], 'inactive and unknown levels do not count')
assert.deepEqual([s.mostCopies[0].name, s.mostCopies[0].count], ['Low', 5], 'holo and normal copies are added up')
assert.deepEqual([s.rarest.name, s.rarest.holo], ['Top', true], 'the holo copy wins a tie')
assert.deepEqual([s.trades.count, s.trades.players, s.trades.top], [3, 2, ['Ann', 2]], 'only completed 2026 trades')
assert.deepEqual([s.trades.declined, s.trades.declinedByMe], [4, 2], 'a cancel only counts when the receiver did it')
assert.deepEqual(s.trades.days.map((d) => d.count), [1, 0, 0, 2], 'quiet days are kept')
assert.deepEqual(s.duels, { matches: [true, false], wins: 1, losses: 1, botWins: 1 })
assert.deepEqual([s.dry.best, s.dry.ongoing, s.dry.end], [4, true, null])
assert.equal(s.avatar, 'https://cdn.discordapp.com/avatars/1/a.png')
assert.deepEqual([s.colors, s.theme], [['#54e0ff', '#54e0ff'], '#05fbff'], 'a bad second colour falls back to the first')

const board = { players: 1000, scores: [[1, 900], [11, 500], [101, 100], [600, 10]] }
assert.deepEqual([9999, 900, 700, 500, 300].map((score) => topPercent(score, board)), [0.1, 0.1, 0.6, 1.1, 5.6])
assert.deepEqual([topPercent(10, board), topPercent(1, board)], [null, null], 'the lower half gets no badge')
assert.deepEqual([0.001, 0.034, 1.23, 1.3, 12.1].map(showPercent), [0.01, 0.03, 1.2, 1.3, 12])

// a: Rare, near the border; r: Rare; c: Common
const tiers = { r: { name: 'R', rank: 100, tier: 'Rare', value: 50, active: true }, a: { name: 'A', rank: 260, tier: 'Rare', value: 20, active: true }, c: { name: 'C', rank: 900, tier: 'Common', value: 1, active: true } }
const dry = (packs, best, now = 0) => buildStats({ account: { username: 'Me', dry_best: best, dry_streak: now }, cards: [], packOpenings: [...packs].map((level, id) => ({ id, result: level === '-' ? [] : [{ level: 'c' }, { level, holo: level === 'r' }] })).reverse() }, tiers).dry
const ended = (d) => [d.end?.name, d.end?.holo]
assert.deepEqual(ended(dry('--rcccrac', 3)), ['R', true], 'finds the card that ended the streak')
assert.deepEqual(ended(dry('rccacrc', 4)), ['R', true], 'a level that has since become Rare')
assert.equal(dry('rcrcc', 2, 2).end, null, 'still going')
assert.equal(dry('--rcrcr', 9).end, null, 'older than the saved packs')

const swap = (mine, theirs) => ({ ...trade('Ann', 'Me', at(11, 2)), from_user: 5, to_user: 9, cards: [...mine.map((level) => ({ level, holo: false, count: 1, from_user: 9 })), ...theirs.map((level) => ({ level, holo: false, count: 1, from_user: 5 }))] })
const rarestOf = (owned, trades) => { const r = buildStats({ account: { username: 'Me' }, cards: owned.map(([level, count]) => ({ level, holo: false, count })), trades }, levels); return [r.rarest.name, r.rarestIs] }
assert.deepEqual(rarestOf([['a', 1], ['b', 3]], [swap([], ['a'])]), ['Low', 'rarest pull'], 'a card from a trade was not pulled')
assert.deepEqual(rarestOf([['a', 1], ['b', 3]], [swap(['a'], ['a'])]), ['Top', 'rarest pull'], 'traded one away and got one back')
assert.deepEqual(rarestOf([['a', 1]], [swap([], ['a'])]), ['Top', 'rarest card'], 'everything came from trades')

assert.deepEqual(rarestOf([['b', 3]], [swap(['a'], ['b'])]), ['Top', 'rarest pull'], 'pulled, then traded away')
assert.deepEqual(rarestOf([['b', 3]], [swap([], ['a']), swap(['a'], [])]), ['Low', 'rarest pull'], 'only passed through')
assert.deepEqual(rarestOf([], [swap(['a', 'unknown'], [])]), ['Top', 'rarest pull'], 'nothing left at all')

const list = { one: level('One', 1, 'Apex', 10000), six: level('Six', 6, 'Mythic', 3400), seven: level('Seven', 7, 'Mythic', 3300) }
const best = (...cards) => buildStats({ account: { username: 'Me' }, cards: cards.map(([level, holo]) => ({ level, holo, count: 1 })) }, list).rarest.name
assert.equal(best(['six', false], ['seven', true]), 'Seven', 'a holo is worth three normal cards')
assert.equal(best(['one', false], ['seven', true]), 'One', 'but not more than that')

const spring = buildStats({ account: { username: 'Me' }, cards: [], trades: [trade('Me', 'Ann', at(9, 1)), trade('Me', 'Ann', at(9, 10))] }, levels)
assert.deepEqual([spring.trades.days.length, spring.trades.days.at(-1).count], [10, 1], 'a clock change at midnight loses no trades')

const empty = buildStats({ account: { username: 'New' }, cards: [] }, levels)
assert.deepEqual([empty.avatar, empty.colors, empty.theme, empty.since], [null, ['#a855f7', '#a855f7'], null, null])
assert.equal(buildStats({ account: { username: 'x', avatar_url: 'https://evil.test/https://cdn.discordapp.com/a.png' }, cards: [] }, levels).avatar, null)
assert.deepEqual([empty.packs, empty.rarest, empty.trades.count, empty.mostCopies.length], [0, null, 0, 0])
for (const bad of [null, [], {}, { account: {} }, { account: { username: 'x' } }, { account: { username: ' ' }, cards: [] }]) {
  assert.throws(() => buildStats(bad, levels), /isn’t a Demon Gacha export/)
}

for (const [slide, rows] of Object.entries(MESSAGES)) {
  assert.equal(rows.at(-1)[0], 0, `${slide} has a message for every amount`)
  assert.deepEqual(rows, [...rows].sort((a, b) => b[0] - a[0]), `${slide} is sorted, biggest first`)
}
assert.equal(message('duels', 9), 'Not much of a dueler.')
assert.equal(message('duels', 1000), 'You must love duels.')
console.log('ok')
