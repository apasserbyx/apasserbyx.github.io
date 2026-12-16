// Two independent swells modulate the low surf and higher foam. The audio clock
// keeps the sound continuous even when timers in a background tab are throttled.
function synthesizeSea(context) {
  const noise = context.createBuffer(2, context.sampleRate * 4, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = noise.getChannelData(channel)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = context.createBufferSource()
  source.buffer = noise
  source.loop = true
  const lowCut = context.createBiquadFilter()
  lowCut.type = 'highpass'
  lowCut.frequency.value = 65
  lowCut.Q.value = 0.5
  source.connect(lowCut)
  const output = context.createGain()
  output.gain.value = 0
  output.connect(context.destination)

  function swell(type, frequency, volume, rate, depth) {
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = 0.55
    const layer = context.createGain()
    layer.gain.value = volume
    lowCut.connect(filter).connect(layer).connect(output)
    for (const [speed, amount] of [[rate, depth], [0.041, volume * 0.14]]) {
      const tide = context.createOscillator()
      const range = context.createGain()
      tide.frequency.value = speed
      range.gain.value = amount
      tide.connect(range).connect(layer.gain)
      tide.start()
    }
  }
  swell('lowpass', 390, 0.36, 0.106, 0.21)
  swell('bandpass', 1300, 0.048, 0.122, 0.036)
  source.start()
  return output.gain
}

export function setupOcean() {
  const buttons = [...document.querySelectorAll('[data-audio]')]
  if (!buttons.length) return
  let context, volume, suspendTimer
  let playing = false

  function show(active, unavailable = false) {
    playing = active
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(active))
      button.title = active ? '暂停海浪声' : '播放海浪声'
      button.querySelector('span').textContent = unavailable ? '声音不可用' : active ? '暂停海浪' : '听海浪'
    }
  }

  function dispose() {
    clearTimeout(suspendTimer)
    if (context) context.close().catch(() => {})
    context = null
    show(false)
  }

  async function toggle() {
    clearTimeout(suspendTimer)
    if (playing) {
      show(false)
      volume.setTargetAtTime(0, context.currentTime, 0.05)
      suspendTimer = setTimeout(() => context.suspend().catch(dispose), 300)
      return
    }

    try {
      if (!context) {
        context = new (window.AudioContext || window.webkitAudioContext)()
        volume = synthesizeSea(context)
      }
      show(true)
      await context.resume()
      if (playing) volume.setTargetAtTime(0.85, context.currentTime, 0.4)
    } catch {
      dispose()
      show(false, true)
    }
  }
  buttons.forEach(button => button.addEventListener('click', toggle))
  window.addEventListener('pagehide', dispose)
}
