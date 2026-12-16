const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
const directory = $$('a', $('#directory').content)
const github = 'https://github.com/apasserbyx'
const url = new URL(location.href)

function read(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
function save(key, value) {
  try { localStorage.setItem(key, value); return true } catch { return false }
}

let messageTimeout
function notice(text) {
  const node = $('.toast')
  node.textContent = text
  node.classList.add('visible')
  clearTimeout(messageTimeout)
  messageTimeout = setTimeout(() => node.classList.remove('visible'), 2300)
}

function updateTheme(night) {
  document.documentElement.dataset.theme = night ? 'night' : 'day'
  const toggle = $('[data-theme-switch]')
  toggle.title = night ? '切换到白天' : '切换到夜晚'
  toggle.setAttribute('aria-label', toggle.title)
  $('meta[name="theme-color"]').content = night ? '#0e1728' : '#ffffff'
}
const nightMode = matchMedia('(prefers-color-scheme: dark)')
updateTheme(document.documentElement.dataset.theme === 'night')
nightMode.addEventListener?.('change', e => {
  if (!read('dark')) updateTheme(e.matches)
})
$('[data-theme-switch]').onclick = () => {
  const night = document.documentElement.dataset.theme !== 'night'
  updateTheme(night)
  save('dark', String(night))
}

const create = $('[data-create]')
const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
const initial = '---\ntitle: "文章标题"\ntopic: 技术笔记\ndescription: "用一两句话介绍文章"\n---\n\n正文写在这里。\n'
create.href = github + '/apasserbyx.github.io/new/main?filename=_posts/' + date + '-' + Date.now() + '.md&value=' + encodeURIComponent(initial)

for (const button of $$('[data-copy]')) {
  button.onclick = async () => {
    const link = new URL(button.dataset.copy, location.origin).href
    try {
      await navigator.clipboard.writeText(link)
      notice('链接已复制')
    } catch {
      window.prompt('复制这个地址', link)
    }
  }
}

function getMarks() {
  try {
    const list = JSON.parse(read('passerby:saved'))
    return new Set(Array.isArray(list) ? list : [])
  } catch { return new Set() }
}

let marks = getMarks()
const favorites = $('[data-favorites]')
const list = $('[data-list]')
const filters = $$('[data-filter]')
const entries = $$('.story')
const selected = new URLSearchParams(location.search).get('topic')
let topic = filters.some(b => b.dataset.filter === selected) ? selected : ''
let saved = Boolean(favorites && url.searchParams.get('saved') === '1')

function refreshMarks() {
  for (const button of $$('[data-save]')) {
    const active = marks.has(button.dataset.save)
    button.setAttribute('aria-pressed', active)
    button.title = active ? '取消收藏' : '收藏文章'
    const title = button.closest('.story')?.querySelector('h3')?.textContent
    button.setAttribute('aria-label', button.title + (title ? '《' + title + '》' : ''))
  }
  if (!list) return
  filters.forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === topic))
  favorites?.setAttribute('aria-pressed', saved)
  let count = 0
  for (const story of entries) {
    const { topic: category, url: path } = story.dataset
    const matches = (!topic || topic === category) && (!saved || marks.has(path))
    story.hidden = !matches || (!favorites && count >= 4)
    if (!story.hidden) count++
  }
  let year
  for (const node of list.children) {
    if (node.hasAttribute('data-year')) {
      year = node
      year.hidden = true
    } else if (year && !node.hidden) year.hidden = false
  }
  const empty = $('[data-empty]')
  empty.hidden = count !== 0
  empty.textContent = saved ? (topic ? '这个主题里还没有收藏。试试「全部」。' : '还没有收藏。点击文章旁的书签，就能在这里找到它。') : '这个主题还没有文章。'
  const more = $('.more')
  if (more) {
    more.href = '/archive/' + (topic ? '?topic=' + encodeURIComponent(topic) : '')
    more.firstChild.textContent = topic ? '查看全部' + topic + ' ' : '查看全部文章 '
  }
}

function filterList() {
  const target = new URL(location.href)
  if (topic) target.searchParams.set('topic', topic)
  else target.searchParams.delete('topic')
  if (saved) target.searchParams.set('saved', '1')
  else target.searchParams.delete('saved')
  history.replaceState(null, '', target)
  refreshMarks()
}

filters.forEach(b => {
  b.onclick = () => { topic = b.dataset.filter; filterList() }
})
if (favorites) {
  favorites.onclick = () => { saved = !saved; filterList() }
}
for (const button of $$('[data-save]')) {
  button.onclick = () => {
    const path = button.dataset.save
    const active = !marks.has(path)
    if (active) marks.add(path)
    else marks.delete(path)
    const persisted = save('passerby:saved', JSON.stringify([...marks]))
    refreshMarks()
    notice(!persisted ? '本机存储不可用，更改只对当前页面有效' : active ? '已加入我的收藏' : '已取消收藏')
    if (saved && !active) favorites.focus({ preventScroll: true })
  }
}
refreshMarks()
addEventListener('storage', e => {
  if (e.key === 'passerby:saved' || !e.key) { marks = getMarks(); refreshMarks() }
  if (e.key === 'dark' || !e.key) updateTheme(e.newValue === 'true' || (!e.newValue && nightMode.matches))
})
addEventListener('pageshow', e => {
  if (e.persisted) {
    marks = getMarks()
    refreshMarks()
    updateTheme(read('dark') === 'true' || (read('dark') === null && nightMode.matches))
  }
})

// Open search instantly using the static catalogue. Fetch full article text only on demand.
const modal = $('#search')
const query = $('input', modal)
const results = $('.results', modal)
const summary = $('.search-summary', modal)
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
const catalog = directory.map(a => ({
  name: a.textContent, type: a.dataset.type, path: a.getAttribute('href'),
  title: normalize(a.textContent), tags: normalize(a.dataset.terms), body: ''
}))
let state = 'idle'
async function fullText() {
  if (state === 'ready' || state === 'loading') return
  state = 'loading'
  try {
    const response = await fetch('/posts.json')
    if (!response.ok) throw Error()
    const posts = await response.json()
    for (const post of posts) {
      const entry = catalog.find(x => x.path === post.url)
      if (!entry) continue
      const fragment = document.createElement('template')
      fragment.innerHTML = post.html
      entry.body = normalize(fragment.content.textContent)
    }
    state = 'ready'
  } catch { state = 'failed' }
  if (modal.open && document.activeElement === query) showResults()
}

function showResults() {
  const words = query.value.trim().split(/\s+/).filter(Boolean).map(normalize)
  const matches = []
  for (const entry of catalog) {
    const ranks = words.map(word => entry.title.includes(word) ? 4 : entry.tags.includes(word) ? 2 : entry.body.includes(word) ? 1 : 0)
    if (ranks.includes(0)) continue
    matches.push({ ...entry, score: ranks.reduce((prev, n) => prev + n, 0) })
  }
  matches.sort((a,b) => b.score - a.score)
  const caption = !words.length ? '快速访问' : matches.length ? '找到 ' + matches.length + ' 个结果' : '没有找到结果，换个关键词试试'
  summary.textContent = caption + (state === 'failed' ? ' · 正文索引暂时不可用' : state === 'loading' ? ' · 正在加载正文' : '')
  results.replaceChildren()
  for (const item of matches) {
    const link = document.createElement('a')
    const type = document.createElement('span')
    type.textContent = item.type
    link.href = item.path
    link.append(type, item.name)
    link.onclick = () => modal.close()
    results.append(link)
  }
  results.scrollTop = 0
}

function openSearch() {
  if (modal.open) return query.focus()
  query.value = ''
  modal.showModal()
  query.focus()
  fullText()
  showResults()
}

if (/Mac|iPhone|iPad/.test(navigator.platform)) $('kbd').textContent = '⌘ K'
$$('[data-search]').forEach(button => button.onclick = openSearch)
$('[data-close]').onclick = () => modal.close()
modal.onclick = e => {
  if (e.target !== modal) return
  const bounds = modal.getBoundingClientRect()
  if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) modal.close()
}
query.oninput = showResults
document.addEventListener('keydown', e => {
  if (e.isComposing || e.defaultPrevented || document.body.classList.contains('focus-immersive')) return
  const typing = e.target.matches('input,select,textarea') || e.target.isContentEditable
  if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.altKey && !e.ctrlKey && !e.metaKey)) {
    e.preventDefault()
    openSearch()
    return
  }
  if (!modal.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    modal.close()
    return
  }
  const choices = [query, ...results.children]
  const current = choices.indexOf(document.activeElement)
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const step = e.key === 'ArrowUp' ? -1 : 1
    choices[(current + step + choices.length) % choices.length].focus()
  }
  if (e.key === 'Enter' && current === 0) {
    e.preventDefault()
    choices[1]?.click()
  }
})

// Preserve links shared by the original single-page blog.
function resolveOldLink() {
  if (location.pathname !== '/') return
  let key
  try { key = decodeURIComponent(location.hash.slice(1)) } catch { return }
  if (['archive','projects','about','tools'].includes(key)) location.replace('/' + key + '/')
  if (key === 'search') {
    history.replaceState(null, '', location.pathname + location.search)
    openSearch()
  }
  if (key === 'home') window.scrollTo(0,0)
  if (key.startsWith('post/')) {
    const source = key.slice(5).replace(/^\//, '')
    const entry = directory.find(a => a.dataset.path === source)
    location.replace(entry ? entry.href : '/archive/')
  }
}
resolveOldLink()
addEventListener('hashchange', resolveOldLink)

const article = $('.prose')
if (article) {
  const toc = $('#toc')
  const headings = $$('h2', article)
  if (headings.length > 1) {
    headings.forEach((heading, i) => {
      if (!heading.id) heading.id = 'section-' + (i + 1)
      const item = document.createElement('li')
      const link = document.createElement('a')
      link.href = '#' + encodeURIComponent(heading.id)
      link.textContent = heading.textContent
      item.append(link)
      $('ol',toc).append(item)
    })
    toc.hidden = false
  }
  const bar = $('.progress')
  function progress() {
    const bottom = article.getBoundingClientRect().bottom + window.scrollY
    const fraction = Math.min(1, scrollY / Math.max(1, bottom - innerHeight))
    bar.style.transform = 'scaleX(' + fraction + ')'
  }
  addEventListener('scroll', progress, { passive:true })
  addEventListener('resize', progress)
  addEventListener('load', progress)
  progress()
}

async function moreRepos() {
  const section = $('#remote-projects')
  if (!section) return
  try {
    const response = await fetch('https://api.github.com/users/apasserbyx/repos?sort=pushed&per_page=30', { signal:AbortSignal.timeout(6000), credentials:'omit' })
    if (!response.ok) return
    const data = await response.json()
    if (!Array.isArray(data)) return
    for (const repo of data) {
      if (repo.private || !repo.name || document.getElementById(repo.name)) continue
      const link = document.createElement('a')
      link.href = github + '/' + encodeURIComponent(repo.name)
      link.target = '_blank'
      link.rel = 'noopener'
      const tag = document.createElement('span')
      tag.className = 'language'
      tag.dataset.lang = tag.textContent = repo.language || 'GitHub'
      link.append(repo.name, tag)
      $('.repo-list', section).append(link)
      section.hidden = false
    }
  } catch { /* The curated projects are always present. */ }
}
moreRepos()
if ($('[data-audio]')) {
  import('./ocean.js').then(m => m.setupOcean()).catch(() => {
    $('[data-audio]').onclick = () => notice('海浪声暂时无法播放，请刷新后重试')
  })
}
