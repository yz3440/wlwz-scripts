import { rounds } from './games.js'
import { menuKeys } from './menu.js'

const $ = (s) => document.querySelector(s)
const match = $('#match'),
  board = $('#board'),
  arena = $('#arena')
const advance = $('#advance'),
  replay = $('#replay'),
  answers = $('#answers')
const names = { reply: '台词接招', recall: '客栈问答' }

export function challenge(episode, chapter, transport) {
  let mode, deck, index, score, phase, resume, selected, cutoff
  $('#arenaTitle').textContent = chapter + ' · 客栈擂台'
  $('#games').onclick = () => {
    arena.showModal()
    $('#reply').focus()
  }
  $('#leave').onclick = () => arena.close()
  for (const key of Object.keys(names))
    $('#' + key).onclick = () => {
      const cards = rounds(episode, key)
      arena.close()
      resume = transport.save()
      mode = key
      deck = cards
      index = score = 0
      match.hidden = false
      $('main').classList.add('gaming')
      clip()
    }
  const direct = new URLSearchParams(location.search).get('game')
  if (Object.hasOwn(names, direct)) {
    $('#games').click()
    $('#' + direct).focus()
  }

  function tally() {
    $('#round').textContent = names[mode] + '　' + (index + 1) + ' / ' + deck.length
    $('#score').textContent = score + ' 文'
  }
  function clip(reveal = false) {
    tally()
    phase = reveal ? 'reveal' : 'clip'
    const q = deck[index]
    board.hidden = true
    $('#skip').hidden = false
    $('#skip').textContent = reveal ? '查看解答' : '跳过片段'
    cutoff = reveal && q.lead ? q.revealEnd : q.stop
    transport.play(reveal && q.lead ? q.stop : q.start)
    $('#skip').focus({ preventScroll: true })
  }
  function freeze() {
    const q = deck[index]
    const revealing = phase === 'reveal'
    phase = revealing ? 'feedback' : 'ask'
    transport.freeze(cutoff)
    $('#skip').hidden = true
    board.hidden = false
    if (revealing) return feedback()
    $('#badge').textContent = '第' + q.scene + '场 · ' + (q.lead ? '接下句' : '记细节')
    $('#lead').textContent = q.lead ? q.lead.speaker + '「' + q.lead.text + '」' : ''
    $('#prompt').textContent = q.prompt
    answers.replaceChildren()
    q.choices.forEach((text, i) => {
      const button = document.createElement('button')
      const number = document.createElement('small')
      number.textContent = i + 1
      button.append(number, text)
      button.onclick = () => {
        if (phase !== 'ask') return
        selected = text
        if (text === q.answer) score++
        tally()
        feedback()
      }
      answers.append(button)
    })
    advance.hidden = true
    replay.textContent = '◀ 重看片段'
    replay.onclick = () => clip()
    answers.firstChild.focus()
  }
  function feedback() {
    phase = 'feedback'
    const q = deck[index]
    const correct = selected === q.answer
    $('#badge').textContent = correct ? '答对了　＋１文' : '差一点'
    $('#lead').textContent = correct ? '' : '你选了「' + selected + '」'
    $('#prompt').textContent = q.lead ? q.last.speaker + '「' + q.answer + '」' : '正解　' + q.answer
    answers.textContent = q.why
    advance.hidden = false
    advance.textContent = index === deck.length - 1 ? '结账 ▶' : '下一题 ▶'
    replay.textContent = q.lead ? '▶ 听下句' : '▶ 重看片段'
    replay.onclick = () => clip(true)
    advance.onclick = () => {
      if (index === deck.length - 1) finish()
      else {
        index++
        clip()
      }
    }
    advance.focus()
  }
  function finish() {
    phase = 'done'
    $('#badge').textContent = chapter + ' · ' + names[mode]
    $('#lead').textContent = ''
    $('#prompt').textContent = '本局入账　' + score + ' / ' + deck.length + ' 文'
    answers.textContent =
      score === deck.length
        ? '满堂彩！这桌客人都给你叫好。'
        : score >= 4
          ? '好记性！掌柜的想请你来管账。'
          : '再听一回，这次留神他们说漏了什么。'
    advance.textContent = '退场 ▶'
    advance.onclick = quit
    replay.textContent = '再来一局'
    replay.onclick = () => {
      deck = rounds(episode, mode)
      index = score = 0
      clip()
    }
    advance.focus()
  }
  function quit() {
    phase = null
    match.hidden = true
    $('main').classList.remove('gaming')
    transport.restore(resume)
    $('#games').focus()
  }
  $('#skip').onclick = freeze
  $('#quit').onclick = quit
  const watching = () => phase === 'clip' || phase === 'reveal'
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && watching()) freeze()
  })
  return {
    get active() {
      return !!phase
    },
    get watching() {
      return watching()
    },
    tick(t) {
      if (watching() && t >= cutoff) freeze()
    },
    key(e) {
      if (e.key === 'Escape') quit()
      else if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
      else if (phase === 'ask') {
        if (/^[123]$/.test(e.key)) answers.children[+e.key - 1].click()
        else menuKeys(e, answers)
      }
    },
  }
}
