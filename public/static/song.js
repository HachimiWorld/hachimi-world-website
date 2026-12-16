// Song page behaviour: a 60-second preview player and lyrics that follow it.
// The page content itself is rendered on the server by worker/index.js.
(() => {
  const API = 'https://api.hachimi.world'
  const LIMIT = 60
  const MAX_DT = 2
  const MIN_PLAY_SECS = 5
  const SEARCH_HOSTS = ['bing.com', 'bing.net', 'baidu.com', 'duckduckgo.com', 'yahoo.com', 'yahoo.co.jp', 'yandex.com', 'yandex.ru', 'yandex.by', 'yandex.kz', 'yandex.com.tr', 'ya.ru']
  const BILIBILI_HOSTS = ['bilibili.com', 'b23.tv']
  const SOCIAL_HOSTS = [
    'x.com', 'twitter.com', 't.co',
    'weibo.com', 'weibo.cn',
    'qq.com', 'wechat.com', 'weixin.com', 'servicewechat.com',
    'zhihu.com',
    'xiaohongshu.com', 'xhslink.com',
    'douyin.com', 'iesdouyin.com',
    'discord.com', 'discord.gg', 'discordapp.com',
    'telegram.org', 't.me', 'telegram.me',
    'reddit.com', 'redd.it',
  ]
  const GOOGLE_HOST_RE = /^(?:[^.]+\.)*google\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/

  const preview = document.getElementById('preview')
  if (!preview?.dataset.src) return

  const btn = preview.querySelector('.preview-btn')
  const bar = preview.querySelector('.preview-bar')
  const time = preview.querySelector('.preview-time')
  const lyrics = document.getElementById('lyrics')
  const lines = lyrics ? [...lyrics.querySelectorAll('p[data-t]')] : []

  const audio = new Audio()
  audio.preload = 'none'
  let limit = Math.min(LIMIT, Number(preview.dataset.duration) || LIMIT)
  let current = null

  const parsedSongId = Number(preview.dataset.songId)
  const songId = Number.isInteger(parsedSongId) && parsedSongId > 0 ? parsedSongId : null
  let listened = 0
  let lastTime = null
  let reported = false

  const hostMatches = (host, domain) => host === domain || host.endsWith('.' + domain)

  function classifyReferrer(referrer) {
    const raw = String(referrer || '').trim()
    if (!raw) return 'direct'
    let url
    try {
      url = new URL(raw)
    } catch {
      return 'other'
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'other'
    const host = url.hostname.toLowerCase().replace(/\.$/, '')
    if (!host) return 'other'
    if (BILIBILI_HOSTS.some(d => hostMatches(host, d))) return 'bilibili'
    if (GOOGLE_HOST_RE.test(host) || SEARCH_HOSTS.some(d => hostMatches(host, d))) return 'search'
    if (SOCIAL_HOSTS.some(d => hostMatches(host, d))) return 'social'
    return 'other'
  }

  function reportPreviewPlay() {
    if (reported || !songId || typeof fetch !== 'function') return
    reported = true
    const referrer_kind = classifyReferrer(document.referrer)
    try {
      Promise.resolve(
        fetch(`${API}/song/preview_play`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ song_id: songId, referrer_kind }),
          keepalive: true,
        })
      ).catch(() => {})
    } catch {}
  }

  function trackPlay(t) {
    if (reported || audio.paused || !songId || limit <= 0) {
      lastTime = audio.paused ? null : t
      return
    }
    if (lastTime != null) {
      const dt = t - lastTime
      if (dt > 0 && dt <= MAX_DT) listened += dt
    }
    lastTime = t
    if (listened >= Math.min(MIN_PLAY_SECS, limit * 0.5)) {
      reportPreviewPlay()
    }
  }

  const fmt = s => {
    s = Math.max(0, Math.floor(s || 0))
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  }

  function render() {
    const t = Math.min(audio.currentTime || 0, limit)
    bar.style.width = `${limit ? (t / limit) * 100 : 0}%`
    time.textContent = `${fmt(t)} / ${fmt(limit)}`
    const playing = !audio.paused
    preview.classList.toggle('is-playing', playing)
    btn.setAttribute('aria-label', playing ? '暂停' : '试听')
    lyrics?.classList.toggle('is-playing', playing && lines.length > 0)
    syncLyrics(t)
  }

  // Highlight the last line whose timestamp has passed and keep it centred in the lyrics box.
  function syncLyrics(t) {
    if (!lines.length) return
    let next = null
    for (const line of lines) {
      if (Number(line.dataset.t) <= t) next = line
      else break
    }
    if (next === current) return
    current?.classList.remove('on')
    current = next
    if (!current) return
    current.classList.add('on')
    if (!audio.paused) {
      lyrics.scrollTo({ top: current.offsetTop - lyrics.clientHeight / 2 + current.clientHeight / 2, behavior: 'smooth' })
    }
  }

  function stopAtLimit() {
    audio.pause()
    lastTime = null
    try { audio.currentTime = 0 } catch (e) {}
    render()
  }

  btn.addEventListener('click', async () => {
    if (!audio.src) audio.src = preview.dataset.src
    if (!audio.paused) {
      audio.pause()
      return
    }
    if ((audio.currentTime || 0) >= limit) {
      try { audio.currentTime = 0 } catch (e) {}
    }
    try { await audio.play() } catch (e) { render() }
  })

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) limit = Math.min(LIMIT, audio.duration)
    if (!reported && !audio.paused && songId && limit > 0 && listened >= Math.min(MIN_PLAY_SECS, limit * 0.5)) {
      reportPreviewPlay()
    }
    render()
  })
  audio.addEventListener('timeupdate', () => {
    const raw = audio.currentTime || 0
    trackPlay(Math.min(raw, limit))
    if (raw >= limit) stopAtLimit()
    else render()
  })
  audio.addEventListener('play', () => {
    lastTime = Math.min(audio.currentTime || 0, limit)
    render()
  })
  audio.addEventListener('pause', () => {
    lastTime = null
    render()
  })
  audio.addEventListener('ended', () => {
    lastTime = null
    render()
  })

  render()
})()
