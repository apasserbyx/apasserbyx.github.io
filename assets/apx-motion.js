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
      timer = setTimeout(finish, 4700)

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
      // The opening and closing shapes share a baseline. Only the mark changes;
      // the white field and subtitle stay stable through the colour cuts.
      const black = '#101010'
      const colors = ['#00dce5', '#f40098', '#ffe300']
      const duration = 3.8
      ctx.lineCap = 'round'
      function draw(points, color = black, fill = false) {
        ctx.beginPath()
        for (const [x,y] of points) ctx.lineTo(x,y)
        if (fill) { ctx.fillStyle = color; ctx.fill() }
        else { ctx.strokeStyle = color; ctx.stroke() }
      }
      function dash(x,y,w) {
        draw([[x-w/2,y],[x+w/2,y]])
      }
      const centers = word.map(path => path.reduce((s,p)=>s+p[0],0)/path.length)
      // Hold the opening dots before growing the strokes into the logo.
      function assemble(t) {
        if (t < .30) {
          dash(-103,0,23); dash(0,0,.1); dash(103,0,23)
          return
        }
        word.forEach((path,k)=>{
          const x = centers[k]
          const seed = k===7 || k===12 || k===17
          const delay = seed ? .30 : .31+.16*Math.abs(x)/290+.045*(k%3)
          const h = smooth((t-delay)/.60)
          if (!h && !seed) return
          const turn = (seed ? sin(h*PI) : 1-h)*(k%2 ? 1 : -1)*1.32
          const size = h*(1+.14*sin(PI*h))
          const cx = seed ? (k-12)*20.6*(1-h)+x*h : x*(.58+.42*h)
          draw(path.map(([px,py],j)=>{
            const dx = (px-x)*size + (samples[j]-.5)*(1-h)*(seed ? (k===12 ? .1 : 23) : (k%3 ? 11 : 1))
            const dy = py*size
            return [cx+dx*cos(turn)-dy*sin(turn), dx*sin(turn)+dy*cos(turn)]
          }))
        })
      }

      // Keyed facets: x, y, base length, height, rotation and ink. A new
      // arrangement lands on each cut, with a short hold between hits.
      const facets = [
        [[-238,12,82,12,-.23,2],[-98,-6,31,22,.4,1],[58,8,107,5,-.81,2],[175,-7,29,13,.2,0],[245,4,48,8,-.32,1]],
        [[-211,-16,44,18,.35,0],[-71,15,53,9,-.6,2],[31,-34,116,6,.69,1],[92,6,27,31,-.6,2],[228,-4,49,18,.45,0]],
        [[-255,5,42,10,.42,0],[-103,-17,38,16,.03,2],[34,4,75,10,-.44,1],[169,-10,49,25,.24,0],[222,17,30,9,-.8,1]],
        [[-215,-15,54,17,-.15,1],[-57,-4,89,6,.5,0],[68,-15,71,25,-.2,2],[237,17,40,15,-1.2,1]],
        [[-263,7,31,11,-.75,2],[-106,21,45,12,-.37,1],[39,-13,86,8,.21,0],[165,-11,32,19,-1.45,2],[252,6,37,12,-.5,0]]
      ]
      function shards(index, strength) {
        for(const [x,y,w,h,r,c] of facets[index]){
          const corners = [[-w*.5,0],[w*.5,0],[w*.24,h]]
          draw(corners.map(([a,b])=>[x+strength*(a*cos(r)-b*sin(r)),y+strength*(a*sin(r)+b*cos(r))]),colors[c],true)
        }
      }
      function ribbon(t) {
        const b = smooth((t-1.51)/.31)*(1-smooth((t-1.89)/.26))
        ctx.lineWidth = 3.3-1.2*b
        segments.forEach((seg,k)=>{
          const q = smooth((t-1.42-.003*k)/.36)
          const swing = sin(q*PI)*sin(.64*k+q)
          const front=[], back=[], patch=[]
          seg.forEach(([x,y,a],i)=>{
            const [wx,wy]=word[k][i]
            const px=wx*(1-q)+q*x+10*swing
            const py=wy*(1-q)+q*y+17*swing
            const d=b*q*cos(a/2+3*(t-1.73)), dx=d*8*sin(a), dy=d*19
            front.push([px+dx,py+dy])
            back.push([px-dx,py-dy])
            patch.push([px-samples[i]*dx,py-samples[i]*dy])
          })
          const c=[3,12,20].indexOf(k)
          if(c>=0 && b>0)draw(front.concat(patch.reverse()),colors[c],true)
          draw(front)
          if(b>0)draw(back)
        })
        if(t<1.78) shards(t<1.56?0:t<1.67?1:2, smooth((t-1.42)/.065)*(1-smooth((t-1.68)/.10)))
        // A single stepped accent at the crossing before the line breaks up.
        if (t >= 2.16 && t < 2.34) {
          const beat = t < 2.24 ? 0 : 1
          const direction = beat ? -1 : 1
          const strength = beat ? .54 : 1
          for (const [x,y,i] of [[-200,-49,0],[0,0,2],[200,49,1]]) {
            const h = (i===2 ? -20 : 16)*strength*direction
            draw([[x-22*strength,y],[x+20*strength,y],[x+8,h+y]],colors[i],true)
          }
        }
        // Brief coloured cuts follow the two lobes and their crossing.
        if(t>1.76){
          const amount=smooth((t-1.76)/.13)
          colors.forEach((color,i)=>{
            const phase=(t-1.98)*2.3+i*2*PI/3
            draw(samples.map(u=>{
              const a=phase+u*.30*amount
              const [x,y]=curve(a), d=b*cos(a/2+3*(t-1.73))
              return [x+d*8*sin(a), y+d*19]
            }),color)
          })
        }
      }
      // Each cell is an alternate geometric drawing of one letter.
      const forms = [
        [[-17,16],[0,-16],[17,16],[-6,7]],
        [[-13,25],[-13,-16],[16,-16],[-7,3]],
        [[17,-12],[-16,-12],[15,13],[-16,13]],
        [[-16,-16],[16,-16],[-16,16],[16,16]],
        [[14,-16],[-16,0],[14,16],[11,2]],
        [[-15,-13],[15,-13],[-15,5],[-15,15],[14,15]],
        [[-12,16],[-12,-15],[14,-15],[4,-6]],
        [[-14,-27],[-14,16],[16,8],[-5,-10]],
        [[-16,-16],[0,2],[16,-16],[-6,24]],
        [[-15,-15],[15,15],[2,0],[15,-15],[-15,15]]
      ]
      function cells(phase, fold) {
        forms.forEach((shape,i)=>{
          const x=60*i-270
          const a=phase*(i%2 ? -1 : 1)*PI/4
          const p=shape.map(([u,v])=>[x+u*cos(a)-v*sin(a),(v*cos(a)+u*sin(a))*fold])
          if ((i+phase)%3===0) draw(p.slice(0,3), colors[(i+2*phase)%3], true)
          draw(p)
        })
      }
      function resolve(t){
        if(t<2.53){
          const h=smooth((t-2.34)/.19)
          segments.forEach((seg,k)=>{
            const x=centers[k]
            draw(seg.map(([px,py],i)=>[
              px*(1-h)+(x+(samples[i]-.5)*26)*h,
              py*(1-h)+h*(samples[i]-.5)*(k%2?27:-27)
            ]))
          })
          shards(t<2.43?3:1,1)
        }else if(t<2.67){
          cells(t<2.60?2:1,1)
          shards(2,.76)
        }else if(t<2.80){
          for(let k=0;k<25;k++)dash((k-12)*23,0,(k+(t<2.735?0:2))%5===0?16:.3)
          shards(0,.67)
        }else if(t<3.02){
          const phase=t<2.87?3:t<2.95?1:0
          cells(phase,.66+.34*smooth((t-2.80)/.08))
          shards(phase+1,.72)
        }else{
          const h=smooth((t-3.02)/.25)
          word.forEach((path,k)=>{
            const x=centers[k]
            draw(path.map(([px,py],i)=>{
              const u=samples[i]-.5
              return [px*h+(x+u*24)*(1-h),py*h+u*(k%2?29:-29)*(1-h)]
            }))
          })
          shards(4,1-h)
        }
      }
      const start=performance.now()
      function tick(now){
        const t=Math.max(0,(now-start)/1000)
        if(t>=duration){finish();return}
        frame.style.opacity=1-smooth((t-3.48)/.32)
        caption.style.opacity=smooth((t-.76)/.38)
        if(t>=3.27){
          canvas.hidden=true
          logo.style.visibility='visible'
        } else {
          ctx.clearRect(-350,-120,700,240)
          ctx.lineWidth=3.3
          if(t<1.42)assemble(t)
          else if(t<2.34)ribbon(t)
          else resolve(t)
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
