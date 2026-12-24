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
    if (active || reduced.matches || !window.HTMLDialogElement) return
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

    let timer, raf
    function finish() {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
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

      // B: split the current glyphs into equal-length portions of the ribbon.
      const {sin,cos,PI,hypot} = Math
      const smooth = x => {
        x = Math.max(0, Math.min(x, 1))
        return x*x*(3-2*x)
      }
      const curve = a => [283*sin(a),49*sin(2*a)]
      const samples = Array.from({length:41}, (_,i) => i/40)
      const byX = (a,b) => a.reduce((s,p)=>s+p[0],0)-b.reduce((s,p)=>s+p[0],0)
      const word = Array.from(logo.children).flatMap((group,i) =>
        Array.from(group.children, path => {
          const len = path.getTotalLength()
          return samples.map(u => {
            const p = path.getPointAtLength(u*len)
            return [p.x+60*i-290,p.y-37]
          })
        })).sort(byX)
      const arc = [0], step = 2*PI/4096
      for (let i=1;i<=4096;i++) {
        const [x,y] = curve(i*step), [a,b] = curve((i-1)*step)
        arc.push(arc[i-1]+hypot(x-a,y-b))
      }
      let idx = 1
      const segments = word.map((_,k)=>samples.map(u=>{
        const distance = (k+.018+.964*u)/word.length*arc[4096]
        while (arc[idx]<distance) idx++
        const a = step*(idx-1+(distance-arc[idx-1])/(arc[idx]-arc[idx-1]))
        return [...curve(a),a]
      })).sort(byX)
      segments.forEach((seg,k)=>{
        const [x,y]=seg[0], w=word[k]
        if(hypot(w[0][0]-x,w[0][1]-y)>hypot(w[40][0]-x,w[40][1]-y)) w.reverse()
      })
      const canvas = document.createElement('canvas')
      const scale = Math.min(4,width/590*devicePixelRatio*1.5)
      canvas.width = Math.ceil(680*scale)
      canvas.height = Math.ceil(220*scale)
      const ctx = canvas.getContext('2d')
      Object.assign(canvas.style,{position:'absolute',left:(left-width*45/590)+'px',
        top:(top-width*73/590)+'px',width:width*680/590+'px',height:width*220/590+'px'})
      logo.after(canvas)
      logo.style.visibility='hidden'
      ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
      ctx.lineJoin='round'
      const colors=['#00c9e4','#fa0084','#ffdb00']
      function draw(points,color,fill=false){
        ctx.beginPath()
        for(const [x,y] of points) ctx.lineTo(x,y)
        if(fill){ctx.fillStyle=color;ctx.fill()}
        else{ctx.strokeStyle=color;ctx.stroke()}
      }
      // Brief staggered glints on the infinity curve.
      function glint(t, b) {
        if(t<=1.64 || t>=1.92)return
        ctx.save()
        const pulse = x => smooth(x/.032)*(1-smooth((x-.032)/.074))
        colors.forEach((color,i)=>{
          const dt=t-1.64-i*.023
          const f=pulse(dt)+.72*pulse(dt-.128)
          if(f<=0)return
          const points=samples.map(u=>{
            const a=(i-1)*.89+.06+(u-.5)*(.07+.16*f)
            const [x,y]=curve(a),d=b*cos(a/2+3*(t-1.2))
            return [x+d*8*sin(a),y+d*19]
          })
          // Split the curves into short chromatic echoes, then snap back.
          const shift = dt < .128 ? 1 : -1
          const side = i===1 ? -1 : 1
          for (let j=1;j<=2;j++){
            ctx.globalAlpha=f*(j===1 ? .87 : .46)
            ctx.lineWidth=j===1?2.4:1.3
            draw(samples.map(u=>{
              const a=(i-1)*.89+.06+(u-.5)*(.42+.48*f)
              const [x,y]=curve(a)
              const drift=f*j*Math.sin(PI*u)
              return [x+shift*side*drift*18,y+shift*drift*9]
            }),colors[(i+j)%3])
          }
          ctx.globalAlpha=f
          ctx.lineWidth=1.2
          const [tx,ty]=points[20]
          draw([[tx-72*f,ty+side*18*f],[tx+86*f,ty-side*19*f]],color)
          ctx.lineWidth=3.3+2*f
          draw(points,color)
          const [x,y]=points[20],sign=i===1?-1:1
          draw([points[7],points[33],[x+9*f,y+sign*14*f]],color,true)
          ctx.lineWidth=1.4
          draw([[x+12,y+sign*10],[x+12+19*f,y+sign*(10+5*f)]],color)
        })
        ctx.restore()
      }
      const start=performance.now()
      function tick(now){
        const t=Math.max(0,(now-start)/1000)
        if(t>=2.8){finish();return}
        frame.style.opacity=1-smooth((t-2.46)/.34)
        caption.style.opacity=smooth((t-.3)/.28)
        if(t>=2.55){
          canvas.hidden=true
          logo.style.visibility='visible'
        } else {
          ctx.clearRect(-350,-120,700,240)
          const b=smooth((t-.80)/.46)*(1-smooth((t-1.32)/.48))
          ctx.lineWidth=3.3-1.2*b
          segments.forEach((seg,k)=>{
            const h=smooth((t-.03-.013*Math.abs(k-12))/.39)
            if(!h)return
            ctx.globalAlpha=smooth(h*4)
            const q=smooth((t-.54-.005*k)/.60)*(1-smooth((t-1.82-.005*(24-k))/.60))
            const swing=sin(q*PI)*sin(.52*k+1.4*q)
            const w=word[k], center=w.reduce((s,p)=>s+p[0],0)/w.length
            const front=[], back=[], patch=[]
            seg.forEach(([x,y,a],i)=>{
              const u=samples[i]
              const px=(h*w[i][0]+(1-h)*(center+14*(u-.5)))*(1-q)+q*x+6*swing
              const py=h*w[i][1]*(1-q)+q*y+11*swing
              const d=b*q*cos(a/2+3*(t-1.2)), dx=d*8*sin(a),dy=d*19
              front.push([px+dx,py+dy])
              back.push([px-dx,py-dy])
              patch.push([px-u*dx,py-u*dy])
            })
            const c=[3,12,20].indexOf(k)
            if(c>=0 && b>0) draw(front.concat(patch.reverse()),colors[c],true)
            draw(front,'#101010');ctx.globalAlpha=1
            if(b>0){ctx.globalAlpha=smooth(b*5);draw(back,'#101010');ctx.globalAlpha=1}
            if(q>0 && q<1 && k%4===1){
              ctx.globalAlpha=sin(PI*q)**2
              const [x,y]=front[20]
              draw([front[0],front[20],[x+9*sin(q*PI),y+12*sin(q*PI)]],colors[k%3],true)
              ctx.globalAlpha=1
            }
          })
          if(t>1.05 && t<2.04)colors.forEach((color,i)=>{
            draw(samples.map(u=>{
              const a=(t-1.15)*3.4+i*2.094+u*.29*smooth((t-1.05)/.25)*smooth((2.04-t)/.15)
              const [x,y]=curve(a), d=b*cos(a/2+3*(t-1.2))
              return [x+d*8*sin(a),y+d*19]
            }),color)
          })
          glint(t,b)
        }
        raf=requestAnimationFrame(tick)
      }
      tick(start)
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
