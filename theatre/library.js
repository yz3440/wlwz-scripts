import { lettering, select } from './menu.js'

const $ = (s) => document.querySelector(s)
const number = (n) => String(n).padStart(2, '0')
export function clock(seconds) {
  return number(Math.floor(seconds / 60)) + ':' + number(Math.floor(seconds % 60))
}
export function bookmark({ ep, start, end }) {
  try {
    const value = Number(localStorage.getItem('tongfu:' + ep))
    if (value > start && value <= end) return value
  } catch {
    /* Browsing without storage is supported. */
  }
  return start
}
export function remember({ ep }, position) {
  try {
    localStorage.setItem('tongfu:' + ep, String(position))
    localStorage.setItem('tongfu:last', String(ep))
  } catch {
    /* Storage is optional. */
  }
}

export function showLibrary(entries, params) {
  const list = $('#entries'),
    search = $('#query'),
    shelf = $('#library')
  const ready = entries.filter((e) => e.scenes)
  let current = Number(params.get('from'))
  try {
    current ||= Number(localStorage.getItem('tongfu:last'))
  } catch {}
  shelf.hidden = false
  lettering($('#seriesLogo'), '章回录')
  $('#available small').textContent = number(ready.length)
  $('#all small').textContent = number(entries.length)

  function card(item, compact) {
    const { ep, title, scenes, start, end, cover } = item
    const b = document.createElement('button')
    if (!scenes) {
      b.setAttribute('aria-disabled', 'true')
      b.tabIndex = -1
    }
    b.dataset.ep = ep
    const [chapter, ...lines] = title.split(/\s+/)
    const name = document.createElement('span')
    name.className = 'couplet'
    for (const text of lines) {
      const half = document.createElement('span')
      half.textContent = text
      name.append(half)
    }
    const label = document.createElement('b')
    label.textContent = chapter
    const info = document.createElement('small')
    info.textContent = scenes ? '可播放' : '未上演'
    if (compact) b.append(label, name, info)
    else {
      const img = document.createElement('img')
      img.alt = ''
      img.loading = 'lazy'
      img.src = cover || 'inn.png'
      const details = document.createElement('span')
      const at = bookmark(item)
      const progress = at === end ? '已看完' : at > start ? '续看 ' + clock(at - start) : scenes + ' 场'
      info.textContent = clock(end - start) + '　·　' + progress
      details.append(name, info)
      b.append(img, label, details)
      if (at > start) b.style.setProperty('--watched', ((at - start) / (end - start)) * 100 + '%')
    }
    if (scenes) b.onclick = () => location.assign('/?ep=' + ep + location.hash)
    return b
  }
  function render() {
    const compact = shelf.classList.contains('archive')
    const term = search.value.trim()
    const rows = compact
      ? entries.filter((e) => (/^\d+$/.test(term) ? e.ep === Number(term) : e.title.includes(term)))
      : ready
    list.replaceChildren(...rows.map((e) => card(e, compact)))
    $('#found').textContent = rows.length + ' 回'
    list.scrollTop = 0
    if (!rows.length) list.textContent = '没有找到这一回'
    const here =
      list.querySelector('[data-ep="' + current + '"]:enabled') ?? list.querySelector('button:enabled')
    if (here) {
      select(here)
      here.scrollIntoView({ block: 'nearest' })
    }
  }
  function tab(all) {
    shelf.classList.toggle('archive', all)
    $('#available').ariaPressed = !all
    $('#all').ariaPressed = all
    $('#lookup').hidden = !all
    render()
  }
  $('#available').onclick = () => tab(false)
  $('#all').onclick = () => tab(true)
  $('#tabs').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.stopPropagation()
      e.preventDefault()
      if (shelf.classList.contains('archive')) search.focus()
      else list.querySelector('.chosen')?.focus()
    }
  })
  search.oninput = render
  list.onfocusin = (e) => {
    if (e.target.dataset.ep && !e.target.hasAttribute('aria-disabled')) current = Number(e.target.dataset.ep)
  }
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) render()
  })
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return
    const all = shelf.classList.contains('archive')
    if (e.key === 'Escape' && all) {
      if (search.value) {
        search.value = ''
        render()
      } else {
        tab(false)
        // Move focus before the next key can reach the now-hidden search field.
        $('#available').focus()
      }
    } else if (e.target === search && !['ArrowDown', 'Enter'].includes(e.key)) return
    else if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      tab(!all)
      list.focus()
    } else if (e.key === 'Enter') {
      if (e.target.closest('#tabs')) return
      list.querySelector('.chosen')?.click()
    } else if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      const options = [...list.querySelectorAll('button')]
      const active = options.indexOf(list.querySelector('.chosen'))
      const dir = e.key === 'ArrowUp' ? -1 : 1
      const next =
        e.target === search ? options[0] : options[(active + dir + options.length) % options.length]
      next?.focus({ preventScroll: true })
      next?.scrollIntoView({ block: 'nearest' })
    } else return
    e.preventDefault()
  })
  if (params.has('ep')) {
    search.value = params.get('ep')
    tab(true)
  } else render()
}
