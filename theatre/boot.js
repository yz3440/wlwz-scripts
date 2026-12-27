import './mixer.js'
import { showLibrary } from './library.js'
const params = new URLSearchParams(location.search)
try {
  const res = await fetch('catalog.json')
  if (!res.ok) throw Error('Catalog ' + res.status)
  const entries = await res.json()
  if (!params.has('ep') && ['reply', 'recall'].includes(params.get('game'))) {
    params.set('ep', entries.find((e) => e.scenes).ep)
    history.replaceState(null, '', '?' + params + location.hash)
  }
  const ep = Number(params.get('ep'))
  if (entries.some((e) => e.ep === ep && e.scenes)) {
    document.querySelector('main').hidden = false
    await import('./player.js')
  } else {
    showLibrary(entries, params)
  }
} catch (error) {
  console.error(error)
  document.querySelector('main').hidden = false
  const status = document.querySelector('#status')
  status.hidden = false
  status.replaceChildren('暂时无法载入演出')
  const link = document.createElement('a')
  link.href = '/'
  link.textContent = '回到回目总览'
  status.append(link)
}
