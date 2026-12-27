// The public index contains titles only for unproduced episodes.
import { readFileSync, readdirSync } from 'node:fs'

export function catalog(episodes) {
  const root = new URL('../content-output/episodes/', import.meta.url)
  return readdirSync(root)
    .filter((name) => /^[1-9]\d*$/.test(name))
    .map(Number)
    .sort((a, b) => a - b)
    .map((ep) => {
      const script = readFileSync(new URL(ep + '/script.txt', root), 'utf8')
      const title = script.split(/\r?\n/, 1)[0].trim()
      const data = episodes.get(ep)
      if (!data) return { ep, title }
      return { ep, title: data.title, start: data.start, end: data.end, scenes: data.scenes.length }
    })
}
