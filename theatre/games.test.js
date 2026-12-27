import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadEpisode, staged } from './episode.js'
import { rounds } from './games.js'

for (const ep of staged) {
  const episode = loadEpisode(ep)
  for (const mode of ['reply', 'recall']) {
    test('Episode ' + ep + ' ' + mode + ' uses six distinct, playable script excerpts', () => {
      const deck = rounds(episode, mode, () => 0)
      const shuffled = rounds(episode, mode, () => 0.99)
      assert.equal(deck.length, 6)
      let end = episode.start
      for (const [i, q] of deck.entries()) {
        assert.ok(q.start >= end && q.stop < episode.end)
        assert.ok(q.stop - q.start > 3 && q.stop - q.start < 16)
        assert.ok(q.first.start >= q.start && q.first.end <= q.stop)
        assert.ok(q.last.script && q.last.speaker && q.why && q.prompt)
        assert.equal(q.choices.length, 3)
        assert.equal(new Set(q.choices).size, 3)
        assert.ok(q.choices.includes(q.answer))
        assert.deepEqual(new Set(q.choices), new Set(shuffled[i].choices))
        assert.notEqual(q.choices.indexOf(q.answer), shuffled[i].choices.indexOf(q.answer))
        if (mode === 'reply') {
          assert.ok(q.lead.end <= q.stop && q.stop <= q.last.start - 0.25)
          assert.ok(q.revealEnd >= q.last.end && q.answer.startsWith(q.last.text))
          assert.ok(!q.lead.text.includes(q.answer))
        } else {
          assert.ok(!q.lead && q.last.end <= q.stop)
        }
        end = q.stop
      }
    })
  }
}
test('a shifted caption cannot silently substitute a different question', () => {
  const episode = loadEpisode(1)
  const [q] = rounds(episode, 'reply')
  q.first.text = 'changed'
  assert.throws(() => rounds(episode, 'reply'), /Check game cue ep1-s1-l10/)
})
