const stage = document.querySelector('.focus-stage')
const modes = stage.querySelectorAll('[data-phase]')
const minutes = document.querySelector('#focus-minutes')
const display = document.querySelector('#focus-time')
const status = document.querySelector('#focus-status')
const action = document.querySelector('#focus-action')
const immersive = document.querySelector('#focus-immersive')
const tip = document.querySelector('#focus-tip')
const defaultTip = tip.textContent
const baseTitle = document.title
const key = 'passerby.focus.v1'
const names = { focus: '专注', rest: '休息' }
const minute = 60000
const validMinutes = n => Number.isInteger(n) && n >= 1 && n <= 180
const initial = () => ({ mode: 'focus', focus: 25, rest: 5, remaining: 25 * minute, deadline: 0 })

function load() {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    if (value && ['focus', 'rest'].includes(value.mode) &&
        validMinutes(value.focus) && validMinutes(value.rest) &&
        Number.isInteger(value.remaining) && value.remaining >= 0 &&
        value.remaining <= value[value.mode] * minute &&
        Number.isSafeInteger(value.deadline) && value.deadline >= 0 &&
        value.deadline <= Date.now() + 180 * minute) return value
  } catch {}
  return initial()
}

let state = load()
let scheduled
let saved = true
const duration = () => state[state.mode] * minute
const otherMode = () => state.mode === 'focus' ? 'rest' : 'focus'
const timeLeft = () => state.deadline
  ? Math.min(state.remaining, Math.max(0, state.deadline - Date.now()))
  : state.remaining

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    saved = true
  } catch {
    saved = false
  }
}

function render() {
  const name = names[state.mode]
  const running = state.deadline > 0
  const done = !running && !state.remaining
  const paused = !running && !done && state.remaining < duration()
  const locked = running || paused
  const end = new Date(state.deadline).toLocaleTimeString('zh-CN', {
    hour: '2-digit', minute: '2-digit', hour12: false
  })

  stage.dataset.state = running ? 'running' : done ? 'done' : paused ? 'paused' : 'ready'
  modes.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.phase === state.mode))
    button.disabled = locked
  })
  document.querySelector('#focus-label').textContent = name + '时长'
  minutes.disabled = locked
  if (minutes.valueAsNumber !== state[state.mode]) minutes.value = state[state.mode]
  action.querySelector('use').setAttribute('href', running ? '#i-pause' : '#i-play')
  action.querySelector('span').textContent = running ? '暂停' : paused ? '继续'
    : '开始' + names[done ? otherMode() : state.mode]
  status.textContent = running ? name + '中 · ' + end + ' 结束'
    : paused ? name + '已暂停'
    : done ? (state.mode === 'focus' ? '专注完成，放松一下吧。' : '休息结束，准备好了吗？')
    : state.mode === 'focus' ? '留出 ' + state.focus + ' 分钟，专心做一件事。'
    : '休息 ' + state.rest + ' 分钟，看看远处的海。'
  tip.textContent = !saved ? '浏览器未允许保存进度，刷新后计时会丢失。'
    : locked ? '重置后可切换模式或调整时长。' : defaultTip
  tick()
}

// Recompute from a wall-clock deadline. A delayed callback never costs an
// extra second, and pausing stores the exact remainder, including milliseconds.
function tick() {
  clearTimeout(scheduled)
  const remaining = timeLeft()
  if (state.deadline && remaining === 0) {
    state.deadline = state.remaining = 0
    save()
    render()
    return
  }
  const seconds = Math.ceil(remaining / 1000)
  const clock = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
  display.textContent = clock
  stage.style.setProperty('--elapsed', (1 - remaining / duration()) * 100 + '%')
  document.title = !remaining ? names[state.mode] + '结束 · Passerby'
    : state.deadline ? clock + ' · ' + names[state.mode] + ' · Passerby' : baseTitle
  if (state.deadline) scheduled = setTimeout(tick, remaining % 1000 || 1000)
}

function reset(mode) {
  state.mode = mode
  state.deadline = 0
  state.remaining = duration()
  save()
  render()
}

minutes.addEventListener('input', () => {
  if (!minutes.disabled && validMinutes(minutes.valueAsNumber)) {
    state[state.mode] = minutes.valueAsNumber
    reset(state.mode)
  }
})
modes.forEach(button => button.addEventListener('click', () => reset(button.dataset.phase)))
document.querySelector('#focus-reset').addEventListener('click', () => reset(state.mode))

action.addEventListener('click', () => {
  if (!minutes.reportValidity()) return
  if (state.deadline) {
    state.remaining = timeLeft()
    state.deadline = 0
  } else {
    if (!state.remaining) {
      state.mode = otherMode()
      state.remaining = duration()
    }
    state.deadline = Date.now() + state.remaining
  }
  save()
  render()
})

function setImmersive(active) {
  document.body.classList.toggle('focus-immersive', active)
  immersive.setAttribute('aria-pressed', String(active))
  immersive.querySelector('span').textContent = active ? '退出沉浸' : '沉浸模式'
  immersive.querySelector('use').setAttribute('href', active ? '#i-close' : '#i-expand')
  immersive.focus({ preventScroll: true })
}
immersive.addEventListener('click', () => {
  if (minutes.reportValidity()) setImmersive(!document.body.classList.contains('focus-immersive'))
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('focus-immersive')) setImmersive(false)
})
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) {
    state = load()
    render()
  }
})
window.addEventListener('pageshow', event => {
  if (event.persisted && saved) state = load()
  render()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) tick()
})
render()
