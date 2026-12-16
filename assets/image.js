// Keep files and encoded output inside this page. Old encodes must never
// replace the result of a newer edit or a new file selection.
const byId = id => document.getElementById(id)
const picker = byId('image-file')
const drop = byId('image-drop')
const preview = byId('image-preview')
const width = byId('image-width')
const quality = byId('image-quality')
const color = byId('image-color')
const status = byId('image-status')
const save = byId('image-save')
const formats = document.querySelectorAll('input[name="format"]')
const format = () => document.querySelector('input[name="format"]:checked').value
const formatHelp = {
  webp: '支持透明背景，适合在网页上使用。',
  jpeg: '适合照片。透明区域会填入所选底色。',
  png: '保留透明背景，使用无损编码。'
}
const size = bytes => bytes < 1024 ? bytes + ' B' : bytes < 1048576
  ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1048576).toFixed(2) + ' MB'
const describe = (w, h, bytes) => w + ' × ' + h + ' · ' + size(bytes)

let file, bitmap, resultURL, downloadName, timeout
let revision = 0

function note(message, error = false) {
  status.textContent = message
  status.classList.toggle('media-error', error)
}

function invalidate() {
  revision++
  clearTimeout(timeout)
  save.disabled = true
  byId('image-after').textContent = '—'
  if (resultURL) URL.revokeObjectURL(resultURL)
  resultURL = null
}

function clear() {
  invalidate()
  bitmap?.close()
  bitmap = file = null
  preview.removeAttribute('src')
  picker.value = width.value = ''
  width.disabled = true
  byId('image-empty').hidden = false
  byId('image-stage').hidden = byId('image-compare').hidden = true
  note('')
}

async function select(files) {
  if (!files.length) return
  const [selected] = files
  const count = files.length
  clear()
  if (count !== 1) return note('请一次选择一张图片。', true)
  if (selected.size > 30 * 1024 ** 2) return note('文件超过 30 MB，请换一张较小的图片。', true)
  const request = revision
  note('正在读取图片…')
  try {
    const header = new Uint8Array(await selected.slice(0, 12).arrayBuffer())
    const tag = String.fromCharCode(...header)
    if (request !== revision) return
    if (!(tag.startsWith('\xff\xd8\xff') || tag.startsWith('\x89PNG\r\n\x1a\n') ||
      (tag.startsWith('RIFF') && tag.slice(8, 12) === 'WEBP'))) {
      return note('请选择 PNG、JPEG 或 WebP 图片。', true)
    }
    const opened = await createImageBitmap(selected)
    if (request !== revision) {
      opened.close()
      return
    }
    file = selected
    bitmap = opened
    const w = bitmap.width, h = bitmap.height
    // Stay below common canvas limits without changing the aspect ratio.
    const scale = Math.min(1, 8192 / w, 8192 / h, Math.sqrt(16000000 / (w * h)))
    const maxWidth = Math.floor(w * scale)
    if (!maxWidth) {
      clear()
      return note('图片比例过于狭长，请裁切后重试。', true)
    }
    width.disabled = false
    width.max = width.value = maxWidth
    byId('image-name').textContent = file.name
    byId('image-before').textContent = describe(w, h, file.size)
    byId('image-empty').hidden = true
    byId('image-stage').hidden = byId('image-compare').hidden = false
    update()
  } catch {
    if (request === revision) note('无法读取图片，请检查文件是否完好，或换一张较小的图片。', true)
  }
}

function update() {
  const ext = format()
  byId('quality-row').hidden = ext === 'png'
  byId('color-row').hidden = ext !== 'jpeg'
  byId('format-note').textContent = formatHelp[ext]
  byId('quality-value').value = quality.value + '%'
  if (!bitmap) return
  invalidate()
  const request = revision
  const w = width.valueAsNumber
  if (!width.validity.valid) {
    return note('宽度请输入 1 到 ' + width.max + ' 之间的整数。', true)
  }
  const h = Math.max(1, Math.round(bitmap.height * w / bitmap.width))
  note('正在生成预览…')
  timeout = setTimeout(() => encode(request, w, h, ext), 140)
}

function encode(request, w, h, ext) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  try {
    const ctx = canvas.getContext('2d')
    if (ext === 'jpeg') {
      ctx.fillStyle = color.value
      ctx.fillRect(0, 0, w, h)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, w, h)
    const type = 'image/' + ext
    canvas.toBlob(blob => {
      canvas.width = canvas.height = 0
      if (request !== revision) return
      if (!blob) return note('转换失败，请减小宽度后重试。', true)
      if (blob.type !== type) return note('当前浏览器无法导出这种格式，请改用其他格式。', true)
      resultURL = URL.createObjectURL(blob)
      downloadName = (file.name.replace(/\.[^.]+$/, '') || 'image') + '-' + w + '.' + (ext === 'jpeg' ? 'jpg' : ext)
      preview.src = resultURL
      byId('image-after').textContent = describe(w, h, blob.size)
      save.disabled = false
      const diff = file.size - blob.size
      const change = Math.abs(diff / file.size * 100).toFixed(1)
      const resized = bitmap.width > Number(width.max) ? '原图较大，已按比例缩小。' : ''
      note(resized + (change === '0.0' ? '文件大小基本不变。' :
        (diff > 0 ? '体积减小 ' : '体积增大 ') + change + '%。'))
    }, type, Number(quality.value) / 100)
  } catch {
    note('转换失败，请减小宽度后重试。', true)
  }
}

document.querySelectorAll('[data-pick]').forEach(button => {
  button.addEventListener('click', () => picker.click())
})
picker.addEventListener('change', () => select(picker.files))
byId('image-clear').addEventListener('click', () => {
  clear()
  document.querySelector('[data-pick]').focus()
})
for (const field of [...formats, width, quality, color]) field.addEventListener('input', update)
drop.addEventListener('dragover', event => {
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  drop.classList.add('dragging')
})
drop.addEventListener('dragleave', event => {
  if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging')
})
drop.addEventListener('drop', event => {
  event.preventDefault()
  drop.classList.remove('dragging')
  select(event.dataTransfer.files)
})
save.addEventListener('click', () => {
  if (!resultURL) return
  const link = document.createElement('a')
  link.href = resultURL
  link.download = downloadName
  link.click()
})
update()

// A controlled transparency test for the companion article. Feed it through
// exactly the same PNG decoder and conversion path as a visitor's own file.
function demonstrateAlpha() {
  const request = revision
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 540
  const ctx = canvas.getContext('2d')
  const sky = ctx.createLinearGradient(0, 130, 0, 425)
  sky.addColorStop(0, '#fff')
  sky.addColorStop(.6, '#f1f9ff')
  sky.addColorStop(1, '#99c6ee')
  ctx.fillStyle = sky
  ctx.shadowColor = '#287fc047'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 16
  ctx.beginPath()
  ctx.moveTo(232, 415)
  ctx.bezierCurveTo(68,415,100,200,252,246)
  ctx.bezierCurveTo(269,150,344,154,373,183)
  ctx.bezierCurveTo(426,38,635,96,627,246)
  ctx.bezierCurveTo(783,197,831,414,658,415)
  ctx.closePath()
  ctx.fill()
  canvas.toBlob(blob => {
    if (!blob || request !== revision) return
    select([new File([blob], 'cloud.png', {type:'image/png'})])
  })
}
byId('cloud-demo').onclick = demonstrateAlpha
if (new URLSearchParams(location.search).get('demo') === 'cloud') demonstrateAlpha()
