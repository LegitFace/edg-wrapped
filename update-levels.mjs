// Refreshes levels.js from the game's public level list and leaderboard. Run: node update-levels.mjs
import { writeFileSync } from 'node:fs'

const levels = {}
for (let page = 1, pages = 1; page <= pages; page++) {
  const res = await fetch(`https://demongacha.com/api/levels?pageSize=200&page=${page}`)
  if (!res.ok) throw new Error(`Page ${page} failed with status ${res.status}`)
  const data = await res.json()
  pages = data.pages
  for (const l of data.items) {
    levels[l.id] = {
      name: l.name,
      rank: l.rank,
      tier: l.tier,
      value: l.value ?? 0,
      p: l.p ?? 0,
      active: l.active,
      yt: l.thumb?.match(/\/vi\/([\w-]+)\//)?.[1] ?? '',
    }
  }
  await new Promise((r) => setTimeout(r, 500))
}

// The score needed for a spread of leaderboard places down to the middle, best first: [place, score]
const board = async (page) => {
  const res = await fetch(`https://demongacha.com/api/leaderboards?page=${page}`)
  if (!res.ok) throw new Error(`Leaderboard page ${page} failed with status ${res.status}`)
  await new Promise((r) => setTimeout(r, 500))
  return res.json()
}
const first = await board(1)
const scores = [1, 2, 4, 8, 16, 32, 50].map((place) => [place, first.unique[place - 1].score])
for (let page = 2; page <= first.pages / 2 + 1; page = Math.ceil(page * 1.2)) {
  const [top] = (await board(page)).unique
  scores.push([top.rank, top.score])
}
const ranks = { players: first.total, scores }

// A script instead of JSON, so the page also works when opened straight from disk.
writeFileSync(new URL('levels.js', import.meta.url), `const LEVELS = ${JSON.stringify(levels)}\nconst RANKS = ${JSON.stringify(ranks)}\n`)
console.log(`Saved ${Object.keys(levels).length} levels and ${scores.length} leaderboard places`)
