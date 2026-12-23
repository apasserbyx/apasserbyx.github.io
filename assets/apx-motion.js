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
      const label = align && document.querySelector('.wordmark p')?.getBoundingClientRect()
      Object.assign(caption.style, { left:left+'px', top:(label ? label.top : top+width*.17)+'px', width:width+'px' })

      // Sample smooth trajectories once. The browser interpolates between
      // samples on the document timeline, independent of display refresh rate.
      const ink = ['#00bdd4', '#ee0082', '#f6cb00']
      const clamp = x => Math.min(1, Math.max(0, x))
      const smooth = x => { x = clamp(x); return x*x*(3-2*x) }
      const duration = 2920
      const animations = []
      Array.from(logo.children).forEach((group, index) => {
        Array.from(group.children).forEach((part, j) => {
          const phase = index * 1.14 + j * 2.42
          const side = Math.cos(phase)
          const sign = Math.sin(phase) < 0 ? -1 : 1
          const delay = 45 + index * 34 + j * 53
          const release = 1210 + index * 26 + j * 36
          part.style.transformBox = 'fill-box'
          part.style.transformOrigin = 'center'
          part.style.strokeDasharray = '1 1'
          const frames = Array.from({length:147}, (_, k) => {
            const ms = k * 20
            const u = clamp((ms - delay) / (690 + j * 45))
            const drift = (1 - smooth(u)) * Math.cos(u * 2)
            const v = clamp((ms - release) / (1120 + j * 60))
            // A wave crosses the word. Tangential motion continues through
            // the apex, then a small damped overshoot settles each stroke.
            const envelope = Math.sin(Math.PI * v) ** 2
            const lift = envelope * Math.sin(1.36 * Math.PI * v)
            const arc = envelope * Math.cos(Math.PI * v)
            const x = -13 * drift + 19 * side * lift + 24 * sign * arc
            const y = sign * (17 * drift + (19 + 14 * Math.abs(side)) * lift) - 9 * side * arc
            const angle = sign * (38 * drift + (58 + 36 * side) * lift + 28 * arc)
            return {
              transform: 'translate('+x.toFixed(3)+'px,'+y.toFixed(3)+'px) rotate('+angle.toFixed(3)+'deg)',
              opacity: smooth(u * 4),
              strokeDashoffset: String(1 - smooth(u * 1.18))
            }
          })
          animations.push(part.animate(frames, {duration, fill:'both'}))
          if (j === 0 && index % 4 !== 1) {
            animations.push(part.animate([
              {stroke:'#101010'}, {stroke:ink[index % 3],offset:.44}, {stroke:'#101010'}
            ], {delay:release+130, duration:605, easing:'ease-in-out'}))
          }
        })
      })
      animations.push(caption.animate([
        {opacity:0, transform:'translateY(6px)'}, {opacity:1, transform:'translateY(0)'}
      ], {delay:770, duration:600, easing:'cubic-bezier(.22,.68,.32,1)', fill:'both'}))
      const fade = frame.animate([{opacity:1},{opacity:0}], {delay:2980,duration:430,easing:'ease-in-out',fill:'forwards'})
      fade.onfinish = finish
      animations.push(fade)
      const origin = document.timeline.currentTime
      if (origin != null) animations.forEach(a => { a.startTime = origin })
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
