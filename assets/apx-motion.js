// One set of paths for the masthead, home wordmark and opening film.
(() => {
  const name = 'apasserbyx'
  const glyphs = {
    a: ['M35 36 A16 16 0 0 0 4 33', 'M4 37 A16 16 0 0 0 31 47', 'M36 32 V52'],
    p: ['M4 21 V67', 'M9 25 A16 16 0 0 1 36 34', 'M36 38 A16 16 0 0 1 5 41'],
    s: ['M33 25 C27 17 9 19 7 27 Q5 33 18 35', 'M22 36 C46 40 28 61 5 47'],
    e: ['M5 35 H36 A16 16 0 0 0 6 28', 'M4 32 A16 16 0 0 0 33 46'],
    r: ['M9 21 V52', 'M13 29 Q18 18 32 21'],
    b: ['M4 6 V39', 'M8 25 A16 16 0 0 1 36 34', 'M36 38 A16 16 0 0 1 5 42'],
    y: ['M4 21 L18 47', 'M36 21 L12 67'],
    x: ['M4 20 L36 52', 'M36 20 L23 33', 'M17 39 L4 52']
  }

  function wordmark() {
    const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag)
    const svg = make('svg')
    svg.setAttribute('viewBox', '0 0 590 74')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '3.3')
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', name)
    svg.style.cssText = 'display:block;width:100%;height:auto;overflow:visible;pointer-events:none'
    Array.from(name).forEach((letter, i) => {
      const group = make('g')
      group.setAttribute('transform', 'translate(' + (5 + i * 60) + ' 0)')
      for (const d of glyphs[letter]) {
        const path = make('path')
        path.setAttribute('d', d)
        path.setAttribute('pathLength', '1')
        group.append(path)
      }
      svg.append(group)
    })
    return svg
  }

  const marks = [...document.querySelectorAll('[data-apx-logo]')].map(host => {
    const svg = wordmark()
    host.replaceChildren(svg)
    return svg
  })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let active = false

  function play() {
    if (active || reduced.matches || !Element.prototype.animate || !window.HTMLDialogElement) return
    const frame = document.createElement('dialog')
    frame.setAttribute('aria-label', 'apasserbyx 开场动画')
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:0;overflow:hidden;background:#fff;color:#101010;cursor:pointer'
    const logo = wordmark()
    const caption = document.createElement('div')
    caption.textContent = 'DEVELOPER'
    caption.style.cssText = 'position:absolute;text-align:center;font:500 clamp(9px,1vw,13px)/1.3 monospace;letter-spacing:.58em;padding-left:.58em;white-space:nowrap'
    const skip = document.createElement('button')
    skip.type = 'button'
    skip.textContent = '跳过  ↗'
    skip.style.cssText = 'position:absolute;right:4vw;bottom:max(4vh,env(safe-area-inset-bottom));border:0;background:none;color:#444;padding:14px;font:12px sans-serif;cursor:pointer'
    frame.append(logo, caption, skip)
    document.body.append(frame)

    let timer
    function finish() {
      clearTimeout(timer)
      window.removeEventListener('pagehide', finish)
      window.removeEventListener('resize', finish)
      reduced.removeEventListener('change', finish)
      if (frame.open) frame.close()
      frame.remove()
      active = false
    }

    try {
      frame.showModal()
      active = true
      frame.addEventListener('click', finish)
      frame.addEventListener('cancel', finish)
      window.addEventListener('pagehide', finish)
      window.addEventListener('resize', finish)
      reduced.addEventListener('change', finish)
      timer = setTimeout(finish, 3900)

      const hero = marks.map(mark => mark.getBoundingClientRect()).sort((a,b) => b.width - a.width)[0]
      const align = hero && hero.width > 180 && hero.top > 0 && hero.bottom < innerHeight
      const width = align ? hero.width : Math.min(780, innerWidth * .8)
      const left = align ? hero.left : (innerWidth - width) / 2
      const top = align ? hero.top : (innerHeight - width * .17) / 2
      Object.assign(logo.style, { position:'absolute', left:left+'px', top:top+'px', width:width+'px' })
      Object.assign(caption.style, { left:left+'px', top:top+width*.15+'px', width:width+'px' })

      const ink = ['#00cee3', '#f10095', '#ffd500']
      logo.querySelectorAll('path').forEach((part, i) => {
        part.style.transformBox = 'fill-box'
        part.style.transformOrigin = 'center'
        part.style.strokeDasharray = '1 1'
        const angle = i * 2.4
        const dx = Math.round(27 * Math.cos(angle))
        const dy = Math.round(33 * Math.sin(angle))
        const turn = (i % 2 ? -1 : 1) * (60 + (i * 47) % 140)
        const scatter = 'translate('+dx+'px,'+dy+'px) rotate('+turn+'deg)'
        const rest = {transform:'none', stroke:'#101010', strokeDashoffset:'0'}
        const start = (i * 13 % 29) / 100
        part.animate([
          {offset:0, opacity:0, strokeDashoffset:'1', transform:scatter},
          {offset:.06+start, opacity:1, strokeDashoffset:'.94', transform:scatter},
          {offset:.40+start*.16, ...rest},
          {offset:.53+start*.12, ...rest},
          {offset:.67+start*.19, ...rest, transform:scatter, stroke:i%3 ? '#101010' : ink[(i/3)%3]},
          {offset:.95+start*.15, ...rest},
          {offset:1, ...rest}
        ].map(step => ({...step, easing:'cubic-bezier(.35,0,.15,1)'})), {duration:2920, fill:'both'})
      })
      caption.animate([{opacity:0},{opacity:1,offset:.17},{opacity:1,offset:.85},{opacity:0}], {delay:1270, duration:2160, fill:'both'})
      frame.animate([{opacity:1},{opacity:0}], {delay:3330,duration:320,fill:'forwards'}).onfinish = finish
    } catch {
      finish()
    }
  }

  document.querySelectorAll('[data-replay]').forEach(control => {
    control.addEventListener('click', e => {
      e.preventDefault()
      play()
    })
  })
  if (!['/', '/index.html'].includes(location.pathname) || location.hash || reduced.matches) return
  try {
    if (sessionStorage.getItem('apx:opened')) return
    sessionStorage.setItem('apx:opened', '1')
  } catch { return }
  play()
})()
