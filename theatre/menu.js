// Paint the title at console resolution. All glyphs come from local system fonts.
export function lettering(canvas, chapter) {
  const g = canvas.getContext('2d')
  const gold = g.createLinearGradient(0, -63, 0, 2)
  ;['#fffdf1', '#fff4b8', '#ffd050', '#d65f11'].forEach((c, i) => gold.addColorStop(i / 3, c))
  g.fillStyle = '#8f2317'
  g.beginPath()
  g.moveTo(2, 83)
  g.quadraticCurveTo(116, 64, 298, 66)
  g.lineTo(266, 70)
  g.lineTo(283, 71)
  g.quadraticCurveTo(160, 73, 32, 96)
  g.lineTo(49, 89)
  g.lineTo(17, 92)
  g.fill()
  g.lineJoin = 'round'
  for (const [i, char] of [...'武林外传'].entries()) {
    g.save()
    g.translate(5 + i * 65, 83 - [0, 6, 3, 10][i])
    g.rotate([-0.15, 0.075, -0.06, 0.035][i])
    g.transform(1, 0, -0.13, 1, 0, 0)
    g.font = '900 73px "Kaiti SC","STKaiti",serif'
    g.strokeStyle = '#160e21'
    g.lineWidth = 4
    g.strokeText(char, 0, 2)
    g.strokeStyle = '#842410'
    g.lineWidth = 2.4
    g.strokeText(char, 0, 1)
    g.fillStyle = gold
    g.fillText(char, 0, 0)
    g.restore()
  }
  g.fillStyle = '#c52715'
  g.fillRect(276, 12, 20, 50)
  g.strokeStyle = '#ffe494'
  g.lineWidth = 1
  g.strokeRect(277.5, 13.5, 17, 47)
  g.fillStyle = '#fff3bc'
  g.font = '900 14px "Kaiti SC",serif'
  ;[...chapter].forEach((ch, i) => g.fillText(ch, 279, 27 + 15 * i))
}
export function select(button) {
  const group = button.closest('.choices')
  if (!group) return
  group.querySelector('.chosen')?.classList.remove('chosen')
  button.classList.add('chosen')
}
export function menuKeys(event, group) {
  const items = [...group.querySelectorAll('button:not([disabled]):not([hidden])')]
  const i = items.findIndex((b) => b.classList.contains('chosen'))
  const dir = { ArrowUp: -1, ArrowDown: 1 }[event.key]
  if (dir) {
    const b = items[(i + dir + items.length) % items.length]
    select(b)
    b.focus({ preventScroll: true })
    b.scrollIntoView({ block: 'nearest' })
  } else if (
    event.key === 'Enter' &&
    (group.contains(event.target) || !event.target.closest('button,input'))
  ) {
    items[Math.max(0, i)].click()
  } else return false
  event.preventDefault()
  return true
}
document.addEventListener('focusin', (e) => {
  if (e.target.matches('.choices button')) select(e.target)
})
document.addEventListener('pointermove', (e) => {
  const b = e.target.closest('.choices button')
  if (b && !b.disabled) select(b)
})
