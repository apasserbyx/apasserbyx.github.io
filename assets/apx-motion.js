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

  // Selected 3.8-second ring-flip film: same mesh math and original word paths.
function inkBox(paths, lineWidth, sx=1, sy=1) {
  let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity
  const r=lineWidth/2
  for (const path of paths) {
    let x=sx*path[0][0], y=sy*path[0][1], prevX=0, prevY=0
    for (let i=1; i<path.length; i++) {
      const u=sx*path[i][0], v=sy*path[i][1]
      const dx=u-x, dy=v-y, len=Math.hypot(dx,dy)
      if (!len) continue
      const rx=r*Math.abs(dy)/len, ry=r*Math.abs(dx)/len
      left=Math.min(left, Math.min(x,u)-rx)
      right=Math.max(right, Math.max(x,u)+rx)
      top=Math.min(top, Math.min(y,v)-ry)
      bottom=Math.max(bottom, Math.max(y,v)+ry)
      // Round joins can protrude beyond both adjacent segments.
      if (prevX*dx<0) {
        if (dx>0) left=Math.min(left,x-r)
        else right=Math.max(right,x+r)
      }
      if (prevY*dy<0) {
        if (dy>0) top=Math.min(top,y-r)
        else bottom=Math.max(bottom,y+r)
      }
      x=u; y=v; prevX=dx; prevY=dy
    }
  }
  return {left,top, width:right-left, height:bottom-top}
}
function makeTurn(word){
  const {sin,cos,PI,hypot,abs,min,max}=Math
  const black='#101010', white='#ffffff'
  const colors=['#00cbdc','#f00883','#ffda00']
  const ease=t=>{t=max(0,min(1,t));return t*t*(3-2*t)}
  const pen=3.3, hair=2.18
  const first=.565, second=2.115, travel=.565, turn=.57
  const box=inkBox(word,pen)
  const quads=Array.from({length:641},(_,i)=>{
    const a=PI*(i/320-.5)
    const dx=280*cos(a), dy=49*cos(2*a)
    const length=hypot(dx,dy)
    return [a,280*sin(a),24.5*sin(2*a),-dy/length,dx/length]
  })
  // Each point belongs to the front (letters) or back (loop) of a turning strip.
  // The return sweep travels the opposite way while the rotation continues.
  const enamel={0:colors[0],2:colors[0],5:colors[1],8:colors[2]}
  function render(t) {
    const layers=[], outlines=[[],[]]
    function draw(p,color=black,fill=false,w=hair){
      if(p.length<2)return
      if(!fill)outlines[w===pen?0:1].push(p)
      layers.push([p,color,fill,fill?0:w])
    }
    function roll(x,y,side,axis=x) {
      const u=max(0,min(1,(axis+286)/572))
      const a=PI*(ease((t-first-travel*u)/turn)+ease((t-second-travel*(1-u))/turn))
      const c=side*cos(a), s=side*sin(a)
      const z=(y+.5)*s+1.65*c
      const lens=(165-1.65)/(165-z)
      const xx=x+.22*(y+.5)*s*(1-(x/288)**2)
      const lift=-10.5*sin(a)**3
      const yy=((y+.5)*c-1.65*s)*lens+lift-.5
      return [xx,yy,c,s]
    }
    function clipEdge(p,q){
      const k=p[2]/(p[2]-q[2])
      return [p[0]+k*(q[0]-p[0]),p[1]+k*(q[1]-p[1]),0,p[3]+k*(q[3]-p[3])]
    }
    function spans(path,emit){
      let run=[]
      for(let j=0;j<path.length;j++){
        const p=path[j],q=path[j-1]
        if(q && (p[2]>=0)!==(q[2]>=0)) {
          run.push(clipEdge(q,p))
          if(p[2]<0) {emit(run); run=[]}
        }
        if(p[2]>=0)run.push(p)
      }
      if(run.length>1)emit(run)
    }
    function clip(p){
      const out=[]
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length]
        if(a[2]>=0)out.push(a)
        if((a[2]>=0)!==(b[2]>=0))out.push(clipEdge(a,b))
      }
      return out
    }
    if(t<first+turn+travel || t>second) {
      word.forEach(stroke=>{
        const sideColor=enamel[roundLetter(stroke)] || black
        const path=stroke.map(([x,y])=>roll(x,y,1))
        spans(path,p=>{
          if(p.some(point=>abs(point[3])>.025)){
            const under=p.map(([x,y,c,s])=>[x,y+Math.sign(s)*min(4.8*abs(s)**2,max(0,28-abs(y)))])
            draw(p.concat(under.reverse()),sideColor,true)
          }
          draw(p,black,false,pen)
        })
      })
    }
    if(t>first && t<second+turn+travel) {
      // A half-twist exchanges the two edges after one circuit.
      const phase=(t-1.9)*.72-.16
      const rail=[[],[]]
      const halfWidth=a=>7.2*cos(a/2+phase)
      const le=box.left+hair/2+abs(halfWidth(-PI/2))
      const ri=box.left+box.width-hair/2-abs(halfWidth(PI/2))
      for(const [a,X,Y,nx,ny] of quads){
        const d=halfWidth(a)
        const x=(le+ri)/2+(ri-le)/2*(X/280)
        const y=box.top+box.height/2+(box.height/2-hair/2-hypot(d,.22))*Y/24.5
        for(const j of [0,1]){
          const h=j===0?d:-d
          rail[j].push(roll(x+nx*h,y+ny*h,-1,X*286/280))
        }
      }
      const band=(i,j,color)=>{
        const poly=rail[0].slice(i,j+1).concat(rail[1].slice(i,j+1).reverse())
        draw(clip(poly),color,true)
      }
      const edge=(i,j)=>{
        rail.forEach(path=>spans(path.slice(i,j+1),p=>draw(p)))
      }
      band(320,640,white)
      band(349,387,colors[2])
      edge(320,640)
      band(0,320,white)
      band(36,69,colors[0])
      band(153,167,colors[1])
      edge(0,320)
    }
    function roundLetter(path){
      return max(0,min(9,Math.round((path[20][0]+270)/60)))
    }
    // Keep the visible ink on the same four edges throughout the turn.
    let sx=1,sy=1,b
    for(let pass=0;pass<3;pass++){
      const boxes=outlines.map((lines,i)=>inkBox(lines,i===0?pen:hair,sx,sy)).filter(b=>b.width>0)
      const left=min(...boxes.map(b=>b.left)),top=min(...boxes.map(b=>b.top))
      b={left,top,width:max(...boxes.map(b=>b.left+b.width))-left,height:max(...boxes.map(b=>b.top+b.height))-top}
      if(pass<2){sx*=box.width/b.width; sy*=box.height/b.height}
    }
    const ops=layers.map(([p,c,f,w])=>[p.map(([x,y])=>[sx*x-b.left,sy*y-b.top]),c,f,w])
    return {ops,opacity:ease(t/.38),caption:Array.from('DEVELOPER',(_,i)=>ease((t-.26-.02*i)/.12))}
  }
  return {box,render,duration:3.8}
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
    frame.dataset.apxOpening = 'ring-flip'
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:0;overflow:hidden;background:#fff;color:#101010;cursor:pointer'
    const logo = wordmark()
    const caption = document.createElement('div')
    const captionLetters=Array.from('DEVELOPER',char=>{
      const letter=document.createElement('span')
      letter.textContent=char
      caption.append(letter)
      return letter
    })
    caption.style.cssText='position:absolute;text-align:center;font:500 clamp(9px,1vw,13px)/1.3 var(--mono,monospace);letter-spacing:.58em;padding-left:.58em;white-space:nowrap'
    const skip = document.createElement('button')
    skip.type = 'button'
    skip.textContent = '跳过  ↗'
    skip.style.cssText = 'position:absolute;right:4vw;bottom:max(4vh,env(safe-area-inset-bottom));border:0;background:none;color:#444;padding:14px;font:12px sans-serif;cursor:pointer'
    // Only this full-screen film fades; the native dialog backdrop must not darken
    // the home page underneath during the final handoff.
    const backdrop = document.createElement('style')
    backdrop.textContent = 'dialog[data-apx-opening]::backdrop{background:transparent}'
    frame.append(logo, caption, skip, backdrop)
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
      const align = hero && hero.width > 0 && hero.height > 0
      const width = align ? hero.width : Math.min(780, innerWidth * .8)
      const left = align ? hero.left : (innerWidth - width) / 2
      const top = align ? hero.top : (innerHeight - width * .17) / 2
      Object.assign(logo.style, { position:'absolute', left:left+'px', top:top+'px', width:width+'px' })
      const label = align && document.querySelector('.wordmark p')?.getBoundingClientRect()
      Object.assign(caption.style, { left:left+'px', top:(label ? label.top : top+width*.17)+'px', width:width+'px' })

      const word = Array.from(logo.children,(group,i)=>Array.from(group.children,path=>{
        const length = path.getTotalLength()
        return Array.from({length:41},(_,k)=>{
          const p = path.getPointAtLength(length*k/40)
          return [p.x+60*i-290,p.y-37]
        })
      })).flat()
      const {box,render,duration} = makeTurn(word)
      const unit = width/590
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden','true')
      const scale = Math.min(4,unit*devicePixelRatio*1.6)
      canvas.width = Math.ceil(box.width*scale)
      canvas.height = Math.ceil(box.height*scale)
      Object.assign(canvas.style, {
        position:'absolute', display:'block',
        left:(left+(295+box.left)*unit)+'px',
        top:(top+(37+box.top)*unit)+'px',
        width:box.width*unit+'px', height:box.height*unit+'px'
      })
      logo.after(canvas)
      logo.style.visibility = 'hidden'
      const ctx = canvas.getContext('2d')
      if (!ctx) { finish(); return }
      ctx.setTransform(canvas.width/box.width,0,0,canvas.height/box.height,0,0)
      ctx.lineJoin = 'round'
      const smooth = t=>{ t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t) }
      const start = performance.now()
      function tick(now) {
        const t = Math.max(0,(now-start)/1000)
        if (t >= duration) { finish(); return }
        // Same film timing as the chosen ring-flip preview. The final settled
        // wordmark fades into the matching real page wordmark and navigation.
        frame.style.opacity = 1-smooth((t-3.48)/.32)
        const {ops,caption:letters,opacity} = render(t)
        ctx.clearRect(0,0,box.width,box.height)
        canvas.style.opacity = opacity
        for (const [path,color,fill,weight] of ops) {
          ctx.beginPath()
          for (const [x,y] of path) ctx.lineTo(x,y)
          if (fill) { ctx.fillStyle=color; ctx.fill('evenodd') }
          else { ctx.strokeStyle=color; ctx.lineWidth=weight; ctx.stroke() }
        }
        captionLetters.forEach((letter,i)=>{ letter.style.opacity=letters[i] })
        raf = requestAnimationFrame(tick)
      }
      tick(start)
    } catch {
      finish()
    }
  }

  if (document.body.dataset.opening === 'off') return
  document.querySelectorAll('[data-replay]').forEach(control => {
    control.addEventListener('click', e => {
      e.preventDefault()
      play()
    })
  })
  if (document.body.dataset.opening === 'manual') return
  if (!['/', '/index.html'].includes(location.pathname) || location.hash || reduced.matches) return
  try {
    if (sessionStorage.getItem('apx:opened')) return
    sessionStorage.setItem('apx:opened', '1')
  } catch { return }
  play()
})()
