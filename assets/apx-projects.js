(() => {
'use strict'
const root = document.querySelector('.px')
if (!root) return
const get = s => root.querySelector(s)
const stage = get('.px-stage'), list = get('.px-list'), panel = get('.px-panel')
const rows = Array.from(list.children)
if (!rows.length) { const empty=document.createElement('p');empty.textContent='暂无展示项目'; list.append(empty); return }
const [prev, next, open] = root.querySelectorAll('.px-controls button')
const number = n => String(n).padStart(2,'0')
const hash = () => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' } }
let active = -1, paintToken = 0
const warmedImages = new Map()
function artworkURL(row) {
  const path=row.dataset.imagePath, fit=row.dataset.imageFit
  if (!/^\/assets\/studio-projects\/[0-9a-f]{64}\.png$/.test(path||'') || !['cover','contain'].includes(fit)) return null
  return location.protocol==='file:' ? new URL('../'+path.slice(1),location.href).href : path
}
function warmAdjacent(index) {
  // At most the two adjacent projects; never fetch the whole directory.
  const wanted=new Set()
  for (const n of [(index+rows.length-1)%rows.length,(index+1)%rows.length]) {
    if(n===index) continue
    const url=artworkURL(rows[n])
    if(url) wanted.add(url)
  }
  for (const url of warmedImages.keys()) if(!wanted.has(url)) warmedImages.delete(url)
  for (const url of wanted) if(!warmedImages.has(url)) {
    const preloaded=new Image()
    preloaded.decoding='async'
    preloaded.src=url
    warmedImages.set(url,preloaded)
  }
}
function paintProject(row, index) {
  const art = get('.px-art'), token = ++paintToken
  stage.classList.remove('has-project-image')
  art.setAttribute('aria-hidden','true')
  art.innerHTML = poster(index)
  const url=artworkURL(row), fit=row.dataset.imageFit
  if (!url) { warmAdjacent(index); return }
  const image=document.createElement('img')
  const fallback=art.querySelector('svg')
  image.className='px-project-image px-image-'+fit
  image.alt=(row.dataset.imageAlt||'').slice(0,160)
  image.decoding='async'
  let shown=false
  function showImage(){
    if (shown || token!==paintToken || !image.naturalWidth || !image.naturalHeight) return
    shown=true
    // The SVG remains underneath the incoming artwork, even on slow networks.
    // A stale request may finish, but it can never replace a newer selection.
    if(fallback) fallback.setAttribute('aria-hidden','true')
    art.append(image)
    stage.classList.add('has-project-image')
    if (image.alt) art.removeAttribute('aria-hidden')
    const clearFallback=()=>{ if(token===paintToken && fallback?.parentNode===art) fallback.remove() }
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) clearFallback()
    else {
      image.addEventListener('animationend',clearFallback,{once:true})
      setTimeout(clearFallback,500)
    }
  }
  image.addEventListener('load',showImage,{once:true})
  // On error, leave the immediately painted original poster in place.
  image.src=url
  if(image.complete) showImage()
  warmAdjacent(index)
}
function count() {
  get('.px-controls span').textContent = number(active+1) + ' / ' + number(rows.length)
}
function select(n, update = true) {
  active = (n + rows.length) % rows.length
  const row = rows[active]
  rows.forEach(a => a.removeAttribute('aria-current'))
  row.setAttribute('aria-current','true')
  if (update && !matchMedia("(max-width:760px)").matches) row.scrollIntoView({block:"nearest"})
  if (list.scrollHeight > list.clientHeight) {
    const shift = row.getBoundingClientRect().top - list.getBoundingClientRect().top
    if (shift < 0 || shift + row.offsetHeight > list.clientHeight) list.scrollTop += shift - list.clientHeight / 2
  }
  paintProject(row, active)
  const title = document.createElement('span')
  title.className = 'px-title'
  title.textContent = row.firstChild?.textContent || row.textContent
  if(row.id==='finfirst') title.setAttribute('data-cn','')
  const size = title.textContent.length
  if (size > 17) title.style.fontSize = size > 50 ? '4cqw' : '7cqw'
  const strip = document.createElement('span')
  strip.className = 'px-strip'
  strip.textContent = row.dataset.label
  get('.px-open').replaceChildren(title, strip)
  get('.px-open').href = row.href
  count()
  if (update) history.replaceState(history.state, '', '#' + encodeURIComponent(row.id))
}
function details() {
  const row = rows[active]
  get('#px-name').textContent = row.firstChild?.textContent || row.textContent
  get('.px-panel p').textContent = row.dataset.desc
  get('.px-panel div').textContent = row.dataset.tech
  const link = get('.px-panel a')
  link.href = row.dataset.source && row.dataset.source !== '#' ? row.dataset.source : row.href
  if (row.id==='finfirst') link.href=row.href
  link.textContent = row.id === 'finfirst' ? '打开首创观察 ↗' : (row.dataset.source || '').startsWith('https://github.com/') ? 'GitHub ↗' : row.dataset.source && row.dataset.source !== '#' ? '查看源码 ↗' : '查看项目 ↗'
  panel.showModal()
}
function fromHash() {
  const target = rows.findIndex(row => row.id === hash())
  select(Math.max(0,target),false)
}
const direct = document.createElement('a')
direct.className = 'px-open'
direct.style.cssText='display:block;width:88%;margin:auto;min-width:0'
get('.px-open').replaceWith(direct)
direct.addEventListener('click',e=>{ if(rows[active].dataset.action==='detail'){e.preventDefault();details()} })
list.addEventListener('click',e=>{const row=e.target.closest('a'); if(row?.dataset.action==='detail'){e.preventDefault();select(rows.indexOf(row));details()} })
stage.hidden = false
fromHash()
window.addEventListener('hashchange',fromHash)
prev.onclick = () => select(active-1)
next.onclick = () => select(active+1)
open.onclick = details
function preview(e) {
  const n = rows.indexOf(e.target)
  if(n >= 0 && n !== active) select(n,false)
}
list.addEventListener('pointerover', e => { if(e.pointerType === 'mouse') preview(e) })
list.addEventListener('focusin',preview)
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,textarea,select,[contenteditable]')) return
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return
  if (['ArrowUp','ArrowDown'].includes(e.key) && !root.contains(e.target)) return
  e.preventDefault()
  select(active + (['ArrowRight','ArrowDown'].includes(e.key) ? 1 : -1))
  if (list.contains(e.target)) rows[active].focus({preventScroll:true})
})
let start
stage.addEventListener('touchstart', e => { start = e.touches.length===1 ? e.touches[0] : null }, {passive:true})
stage.addEventListener('touchend', e => {
  if (!start) return
  const dx = start.clientX - e.changedTouches[0].clientX
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(start.clientY-e.changedTouches[0].clientY)) select(active+Math.sign(dx))
  start = null
}, {passive:true})

async function repositories() {
  if(Array.isArray(window.__studioPreviewMetadata)) return window.__studioPreviewMetadata
  const read = async url => {
    const res = await fetch(url,{credentials:'omit'})
    if(!res.ok) throw Error()
    const data = await res.json()
    if (!Array.isArray(data)) throw Error()
    return data
  }
  const snapshot = read('/assets/repos.json').catch(()=>[])
  const live = async () => {
    const all = []
    for(let page=1;page<=20;page++){
      const batch = await read('https://api.github.com/users/apasserbyx/repos?type=owner&sort=pushed&per_page=100&page='+page)
      all.push(...batch)
      if(batch.length<100)break
    }
    return all
  }
  try {
    const data = await Promise.race([live(),new Promise(resolve=>setTimeout(()=>resolve(null),1800))])
    return data?.length ? data : snapshot
  } catch { return snapshot }
}
repositories().then(items => {
  for (const row of rows) {
    if (!row.dataset.repo || row.id==='finfirst') continue
    const repo=items.find(r=>r && !r.private && !r.disabled && !r.topics?.includes('blog-hidden') && String(r.name||'').toLowerCase()===row.dataset.repo.toLowerCase())
    if (!repo) continue
    const tech=[repo.language,repo.pushed_at?.slice(0,10),Number.isFinite(repo.stargazers_count)?'★ '+repo.stargazers_count:''].filter(Boolean).join('   /   ')
    if(tech) row.dataset.tech=tech
  }
  count()
}).catch(()=>{})
// All artwork is drawn locally. Remote text is only inserted via textContent.
function poster(index) {
  const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('')
  const colors = [
    ['#ff6d40','#ffb364','#fff3cd','#ff4929'],
    ['#57d6fb','#a4fff4','#fff','#155df7'],
    ['#cfb1fc','#f3c9ef','#fef9f1','#a30eff'],
    ['#d8fe66','#acffd4','#faffed','#05b893'],
    ['#d7e6fc','#f4f0ff','#fff','#155dff']
  ]
  const [top, bottom, light, ink] = colors[index % colors.length]
  const art = [
    () => `<g transform="translate(688 414) rotate(-22)">
      <circle r="355" fill="${light}"/>
      <circle r="314" fill="none" stroke="${top}" stroke-width="60"/>
      ${repeat(60,i=>`<path transform="rotate(${6*i})" d="M0 -342v${i%5 ? 14 : 50}" stroke="${light}" stroke-width="${i%5 ? 2 : 6}"/>`)}
      <path d="M0 0V-355A355 355 0 0 1 307 177Z" fill="${ink}" opacity=".83"/>
      <circle r="92" fill="${bottom}"/><circle r="18" fill="white"/>
      <path d="M0 -398V41" stroke="white" stroke-width="5"/>
    </g>`,
    () => repeat(29,i => {
      const y = 580 - 360*Math.sin(i/10) + 118*Math.cos(i*2.9)
      return `<g transform="translate(${36*i} ${y})"><path d="M0 0v910h34V-19Z" fill="${light}" opacity=".64"/><path d="M34 -19l17 10v900H34Z" fill="${ink}" opacity=".38"/></g>`
    }),
    () => repeat(27,i => `<rect x="${115+i*19}" y="${-123+i*22}" width="560" height="494" transform="rotate(${i*2.7-50} 610 414)" fill="${i===26?light:'none'}" stroke="${i%4?light:ink}" stroke-width="3"/>`),
    () => repeat(24,i=>`<path transform="translate(618 338) scale(${(25-i)/19})" d="M0 -405L312 -294V6Q302 263 0 440Q-302 263 -312 6V-294Z" stroke="${i%6?light:ink}" stroke-width="3" fill="none"/>`),
    () => repeat(60,i=>`<ellipse cx="600" cy="405" rx="405" ry="186" fill="none" stroke="${i%8?light:ink}" stroke-width="2" transform="rotate(${3*i} 540 402)"/>`)
  ]
  return `<svg viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="px-bg" x2=".36" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
    <pattern id="px-grid" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" opacity=".18"/></pattern></defs>
    <path fill="url(#px-bg)" d="M0 0H1000V800H0z"/>
    ${art[index % art.length]()}
    <path fill="url(#px-grid)" d="M0 0H1000V800H0z"/>
    </svg>`
}
})()
