(() => {
  const sections = new Map([
    ['/', ['首页', 'HOME']], ['/archive/', ['文章', 'JOURNAL']],
    ['/projects/', ['项目', 'PROJECTS']], ['/about/', ['关于', 'ABOUT']],
    ['/tools/', ['工具箱', 'TOOLS']], ['/finfirst/', ['首创观察', 'FINFIRST']]
  ])
  const key = 'apx:section-click'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let current

  function show(path) {
    current?.remove()
    if (reduced.matches || !sections.has(path) || !Element.prototype.animate) return
    const [name, caption] = sections.get(path)
    const el = document.createElement('div')
    current = el
    el.setAttribute('aria-hidden', 'true')
    const bottom = document.querySelector('.masthead, header')?.getBoundingClientRect().bottom || 64
    el.style.cssText = 'position:fixed;right:5vw;z-index:9999;pointer-events:none;user-select:none;color:#101010;font:900 clamp(32px,4vw,58px)/1.2 sans-serif;letter-spacing:.05em;text-shadow:0 0 5px #fff;text-align:left'
    el.style.top = Math.max(12, Math.min(bottom + 14, innerHeight * .3)) + 'px'
    if (getComputedStyle(document.body).color.match(/^rgb\(2[0-5]\d,/)) {
      el.style.color = '#fff'
      el.style.textShadow = '0 0 5px #111'
    }
    const title = document.createElement('div')
    title.textContent = name
    const bar = document.createElement('div')
    bar.textContent = caption
    bar.style.cssText = 'background:#050505;color:white;font:11px/20px monospace;letter-spacing:.14em;padding:0 9px;transform-origin:left;text-shadow:none;margin-top:4px;min-width:96px'
    el.append(title, bar)
    document.body.append(el)
    title.animate([{opacity:0, transform:'translateY(12px)'},{opacity:1, transform:'none'}], {duration:210,easing:'ease-out'})
    bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}], {delay:150,duration:310,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'})
    el.animate([{opacity:1},{opacity:0,transform:'translateY(-5px)'}], {delay:1120,duration:190,fill:'forwards'}).onfinish = () => el.remove()
    setTimeout(() => el.remove(), 1600)
  }

  window.addEventListener('pagehide', () => current?.remove())
  window.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduced.matches) return
    const link = e.target.closest?.('a[href]')
    if (!(link instanceof HTMLAnchorElement) || link.target && link.target !== '_self' || link.hasAttribute('download')) return
    const url = new URL(link.href, location.href)
    if (url.origin !== location.origin || url.hash || !sections.has(url.pathname)) return
    try { sessionStorage.setItem(key, JSON.stringify([url.pathname, Date.now()])) } catch {}
  })
  try {
    const saved = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (!saved || performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return
    const [path, time] = JSON.parse(saved)
    if (location.pathname === path && Date.now() - time < 10000) show(path)
  } catch {}
})()
