// Refreshes levels.js from the game's public level list. Run: node update-levels.mjs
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

// A script instead of JSON, so the page also works when opened straight from disk.
writeFileSync(new URL('levels.js', import.meta.url), `const LEVELS = ${JSON.stringify(levels)}\n`)
console.log(`Saved ${Object.keys(levels).length} levels`)
