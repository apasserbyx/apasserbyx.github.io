// One second on a 24 fps exposure sheet. Frames use the article's 1-based numbering.
const frames = 24
const ground = 228
const radius = 26
const travel = 159
const lab = document.querySelector('.jump-lab')
const get = name => lab.querySelector('#jump-' + name)
const timeline = get('frame')
const play = get('play')
const speed = get('speed')
const squash = get('shape')
const rebound = get('bounce')
const trace = get('trace')
const keys = [...lab.querySelectorAll('[data-frame]')]
const cursor = lab.querySelector('.jump-cursor')
const lanes = [...lab.querySelectorAll('.jump-lane')].map(lane => ({
  ball: lane.querySelector('.jump-subject'),
  shadow: lane.querySelector('.jump-shadow'),
  trail: lane.querySelector('.jump-trail')
}))

// Heights describe the bottom of each ball, so compressing it never sinks it through the floor.
function arc(frame, start, end) {
  const t = (frame - start) / (end - start)
  return Math.max(0, 4 * t * (1 - t))
}

function sample(frame, natural) {
  if (!natural) return { height: Math.max(0, 1 - Math.abs(frame - 12) / 11), scale: 1 }
  const bounce = Number(rebound.value) / 100
  const height = arc(frame, 5, 17) + bounce * arc(frame, 18, 22)
  const recoil = Math.sqrt(bounce / 0.12)
  const stretch = {
    2: -0.17, 3: -0.51, 4: -0.88, 5: 0.55, 6: 0.35, 7: 0.14, 8: 0.05,
    14: 0.05, 15: 0.14, 16: 0.35, 17: 0.55, 18: -1,
    19: bounce ? 0.17 * recoil : -0.32, 21: 0.14 * recoil, 22: -0.28 * recoil, 23: 0.07 * recoil
  }
  return { height, scale: 1 + (stretch[frame] || 0) * Number(squash.value) / 100 }
}

function place(ball, pose) {
  const y = ground - radius * pose.scale - travel * pose.height
  // Reciprocal scaling preserves the silhouette's area as the ball changes shape.
  ball.setAttribute('transform', `translate(0 ${y}) scale(${1 / pose.scale} ${pose.scale})`)
}

function position(lane, pose, previous) {
  place(lane.ball, pose)
  lane.shadow.setAttribute('rx', 29 - 13 * pose.height)
  lane.shadow.setAttribute('ry', 6 - 3 * pose.height)
  lane.shadow.setAttribute('opacity', 0.38 - 0.28 * pose.height)
  lane.trail.setAttribute('visibility', trace.checked ? 'visible' : 'hidden')
  if (trace.checked) {
    for (let i = 0; i < previous.length; i++) place(lane.trail.children[i], previous[i])
  }
}

function plot() {
  for (const [lane, id] of ['line', 'arc'].entries()) {
    const points = Array.from({ length: frames }, (_, i) => {
      const pose = sample(i + 1, lane === 1)
      return `${i * 10},${58 - pose.height * 50}`
    })
    get(id).setAttribute('points', points.join(' '))
  }
  for (const control of [squash, rebound]) {
    const percent = control.value + '%'
    control.setAttribute('aria-valuetext', percent)
    lab.querySelector('#' + control.id + '-value').textContent = percent
  }
}

let current = 1
let animationId = null
let startedAt = 0
let startFrame = 1

function explain(f) {
  if (animationId !== null) return '暂停后可以逐帧观察。打开残影，比较相邻两帧的距离。'
  if (f === 1) return '两颗球从同一高度出发。下一帧，左球上升，右球开始蓄力。'
  if (f <= 4) return +squash.value ? '左球已经上升，右球仍贴着地面。蓄力时压低重心，给起跳留出空间。' : '形变已关闭，右球在原地等候。增加形变幅度，看看蓄力的区别。'
  if (f === 5) return +squash.value ? '右球由扁变长，球底仍贴地。下一帧就能看见它和地面之间的空隙。' : '右球即将离地。打开形变，就能在蹬地这一帧看见纵向拉伸。'
  if (f < 11) return '右球刚离地时上升最快，越往上，相邻两帧的间距越小。'
  if (f === 11) return '右球到达顶点。前后各看一帧，它在高处几乎停住了，左球还在上升。'
  if (f < 17) return '右球越落越快，影子也越来越深。左球在第 12 帧到顶，然后匀速下降。'
  if (f === 17) return '右球刚刚触地。再走一帧，观察球底不动时球顶的位置。'
  if (f === 18) return +squash.value ? '这一帧压得最扁。对比第 17 帧，球顶继续向下，球底仍然贴地。' : '形变幅度为零，接触地面时依然是正圆。试着增加形变幅度。'
  if (f <= 21) return +rebound.value ? '小跳的最高点在第 20 帧。回弹高度按第一次跳跃的高度计算。' : '回弹已关闭。调高回弹高度，实线末端就会多出一段小弧线。'
  return '观察最后几帧。两颗球重新站稳，短暂的停顿让下一跳更清楚。'
}

function render(frame) {
  current = frame
  timeline.value = frame
  timeline.setAttribute('aria-valuetext', '第 ' + frame + ' 帧，共 24 帧')
  get('current').textContent = String(frame).padStart(2, '0')
  cursor.style.left = ((frame - 1) / (frames - 1)) * 100 + '%'
  lanes.forEach((lane, i) => {
    const pose = offset => sample(Math.max(1, frame - offset), i === 1)
    position(lane, pose(0), trace.checked ? [pose(2), pose(1)] : [])
  })
  if (animationId === null) {
    keys.forEach(key => key.setAttribute('aria-current', String(+key.dataset.frame === frame)))
    get('tip').textContent = explain(frame)
  }
}

function setPlaying(active) {
  if (active) {
    startFrame = current
    startedAt = performance.now()
    animationId = requestAnimationFrame(tick)
    keys.forEach(key => key.removeAttribute('aria-current'))
    get('tip').textContent = explain(current)
  } else {
    cancelAnimationFrame(animationId)
    animationId = null
  }
  play.querySelector('span').textContent = active ? '暂停' : '播放'
  play.querySelector('use').setAttribute('href', active ? '#i-pause' : '#i-play')
}

function tick(now) {
  const elapsed = Math.max(0, now - startedAt)
  const elapsedFrames = Math.floor(elapsed * frames * Number(speed.value) / 1000)
  const next = (startFrame - 1 + elapsedFrames) % frames + 1
  if (next !== current) render(next)
  animationId = requestAnimationFrame(tick)
}

function seek(frame) {
  if (animationId !== null) setPlaying(false)
  render(frame)
}

play.addEventListener('click', () => {
  if (animationId === null) setPlaying(true)
  else seek(current)
})
timeline.addEventListener('input', () => seek(Number(timeline.value)))
timeline.addEventListener('pointerdown', () => seek(current))
get('prev').addEventListener('click', () => seek(current === 1 ? frames : current - 1))
get('next').addEventListener('click', () => seek(current === frames ? 1 : current + 1))
keys.forEach(key => key.addEventListener('click', () => seek(+key.dataset.frame)))
speed.addEventListener('change', () => {
  startFrame = current
  startedAt = performance.now()
})
trace.addEventListener('change', () => render(current))

// While paused, show the result of an adjustment at the most informative frame.
squash.addEventListener('input', () => {
  plot()
  render(animationId === null && ![4, 5, 17, 18].includes(current) ? 18 : current)
})
rebound.addEventListener('input', () => {
  plot()
  render(animationId === null ? 20 : current)
})
get('reset').addEventListener('click', () => {
  squash.value = squash.defaultValue
  rebound.value = rebound.defaultValue
  speed.value = '1'
  trace.checked = false
  plot()
  seek(1)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && animationId !== null) seek(current)
})

// Start still, including for reduced-motion visitors. An article can deep-link to a pose.
const initial = Number(new URLSearchParams(location.search).get('frame'))
plot()
render(Number.isInteger(initial) && initial >= 1 && initial <= frames ? initial : Number(timeline.defaultValue))
