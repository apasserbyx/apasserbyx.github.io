const field = id => document.getElementById('postcard-' + id)
const message = field('message')
const author = field('author')
const date = field('date')
const save = field('save')
const canvas = field('preview')
const pen = canvas.getContext('2d')
const scenes = document.querySelectorAll('input[name="coast"]')
const today = new Date()
date.value = new Date(today - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
if (document.documentElement.dataset.theme === 'night') scenes[1].checked = true

const serif = '"Kaiti SC", KaiTi, "Songti SC", SimSun, "Noto Serif CJK SC", serif'
const sans = '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null
const characters = text => segmenter
  ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text)

let scene, night, request = 0, exporting = false

function status(text, error = false) {
  field('status').textContent = text
  field('status').classList.toggle('media-error', error)
}

async function loadScene() {
  const task = ++request
  scene = null
  night = scenes[1].checked
  save.disabled = true
  status('正在展开明信片…')
  const image = new Image()
  image.src = night ? '/assets/night.webp' : '/assets/coast.webp'
  try {
    await image.decode()
    if (task !== request) return
    scene = image
    render()
  } catch {
    if (task === request) status('风景加载失败，请换一片海或刷新后重试。', true)
  }
}

// Measure real glyphs, including emoji and explicitly requested line breaks.
function fitLines(text) {
  for (let size = 68; size >= 36; size -= 2) {
    pen.font = size + 'px ' + serif
    const lines = []
    for (const paragraph of text.split('\n')) {
      let row = ''
      for (const glyph of characters(paragraph)) {
        const next = row + glyph
        if (pen.measureText(next).width > 1390 && row) {
          if (/^[，。、；！？：）》」”’…,.!?]/u.test(glyph) && pen.measureText(next).width <= 1470) {
            row = next
            continue
          }
          lines.push(row)
          row = ''
        }
        row += glyph
      }
      lines.push(row)
    }
    const pitch = Math.round(size * 1.52)
    if (lines.length * pitch <= 380) return { lines, pitch }
  }
}

function drawStamp(ink) {
  pen.save()
  pen.translate(1827, 975)
  pen.rotate(0.115)
  pen.fillStyle = '#fff'
  pen.shadowColor = '#11284535'
  pen.shadowBlur = 13
  pen.shadowOffsetY = 3
  pen.fillRect(-130, -148, 260, 296)
  pen.shadowBlur = pen.shadowOffsetY = 0
  pen.strokeStyle = ink
  pen.lineWidth = 3
  pen.setLineDash([5, 9])
  pen.strokeRect(-122, -140, 244, 280)
  pen.setLineDash([])
  // The traveller and cat appear a second time in the stamp.
  const crop = scene.naturalHeight * .66
  pen.drawImage(scene, scene.naturalWidth * .782 - crop / 2,
    scene.naturalHeight * .29, crop, crop, -105, -121, 210, 210)
  pen.textAlign = 'center'
  pen.font = '600 22px ' + sans
  pen.fillStyle = ink
  pen.fillText('P A S S E R B Y', 0, 113)
  pen.restore()

  pen.save()
  pen.translate(1905, 1196)
  pen.rotate(-.14)
  pen.globalAlpha = .78
  pen.strokeStyle = pen.fillStyle = ink
  pen.lineWidth = 4
  for (const radius of [125, 108]) {
    pen.beginPath()
    pen.arc(0, 0, radius, 0, 2 * Math.PI)
    pen.stroke()
  }
  pen.beginPath()
  pen.arc(0, -38, 25, Math.PI, 2 * Math.PI)
  pen.moveTo(-58, -38)
  pen.lineTo(58, -38)
  pen.stroke()
  pen.font = 'bold 29px ' + sans
  pen.textAlign = 'center'
  pen.fillText(date.value.replaceAll('-', '.'), 0, -1, 183)
  pen.font = '600 20px ' + sans
  pen.fillText('海 岸 邮 局', 0, 47)
  for (let y = -32; y <= 32; y += 32) {
    pen.beginPath()
    pen.moveTo(-271, y)
    pen.bezierCurveTo(-208, y - 48, -177, y + 46, -109, y)
    pen.stroke()
  }
  pen.restore()
}

function render() {
  field('length').textContent = message.value.length + ' / 96'
  save.disabled = true
  if (!scene) return
  const text = message.value.trim()
  const ink = night ? '#364882' : '#1967a7'
  pen.fillStyle = night ? '#f6f7fe' : '#fffdf7'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(scene, 54, 54, 2052, 684)
  pen.textBaseline = 'middle'
  pen.fillStyle = ink
  pen.font = 'bold 37px ' + sans
  pen.fillText('海 岸 来 信', 108, 841)
  pen.fillRect(327, 839, 70, 3)
  pen.font = '600 27px ' + sans
  pen.fillText('P O S T C A R D', 425, 841)
  pen.fillStyle = '#bec8d8'
  pen.fillRect(1601, 810, 2, 530)
  drawStamp(ink)
  pen.fillStyle = '#172f4d'
  const layout = fitLines(text)
  if (layout) {
    const { lines, pitch } = layout
    const top = 1073 - (lines.length - 1) * pitch / 2
    lines.forEach((line, index) => pen.fillText(line, 108, top + index * pitch, 1470))
  }
  if (author.value.trim()) {
    pen.textAlign = 'right'
    pen.font = '45px ' + serif
    pen.fillText('— ' + author.value.trim(), 1498, 1314, 1350)
    pen.textAlign = 'left'
  }
  pen.save()
  pen.transform(1, 0, -.5, 1, 0, 0)
  for (let x = -64; x < 2200; x += 108) {
    pen.fillStyle = ink
    pen.fillRect(x, 0, 51, 13)
    pen.fillStyle = '#df6e56'
    pen.fillRect(x + 768, 1427, 51, 13)
  }
  pen.restore()
  canvas.setAttribute('aria-label', (night ? '星夜' : '晴日') + '海岸明信片，' + text + ' ' + author.value + ' ' + date.value)
  if (!text) return status('写下寄语后就可以下载明信片了。', true)
  if (!layout) return status('文字行数过多，请减少换行。', true)
  if (!date.validity.valid) return status('请选择完整、有效的日期。', true)
  save.disabled = exporting
  status(exporting ? '正在生成高清图片…' : '寄语仅用于本机预览和导出。')
}

for (const choice of scenes) choice.addEventListener('change', loadScene)
for (const input of [message, author, date]) input.addEventListener('input', render)
save.addEventListener('click', async () => {
  const filename = 'postcard-' + date.value + (night ? '-night' : '-day') + '.png'
  exporting = true
  render()
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    exporting = false
    render()
  } catch {
    exporting = false
    render()
    status('图片生成失败，请稍后重试。', true)
  }
})
loadScene()
