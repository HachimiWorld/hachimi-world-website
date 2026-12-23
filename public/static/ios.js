// iOS guide (/ios/, /en/ios/): point the download button straight at the latest IPA
// and wire up copy buttons for the AltSource subscription URL.
(() => {
  const API = 'https://api.hachimi.world'
  const LANG = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'
  const COPY_LABEL = LANG === 'zh' ? { idle: '复制', done: '已复制' } : { idle: 'Copy', done: 'Copied' }

  const btn = document.getElementById('ipa-dl')
  if (btn) {
    async function latestIpa() {
      try {
        const r = await fetch(`${API}/version/latest_batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variants: ['release-ios'] }),
        })
        const d = await r.json()
        if (!d.ok) throw new Error('api error')
        return d.data[0]
      } catch {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script')
          s.src = '/static/fallback.js'
          s.onload = resolve
          s.onerror = reject
          document.head.appendChild(s)
        })
        return window.HW_FALLBACK.versions.find(v => v.variant === 'release-ios')
      }
    }

    latestIpa().then(v => {
      if (!v?.url) return
      btn.href = v.url
      const ver = String(v.version_name || '').split('-')[0]
      if (ver) btn.querySelector('span').textContent += ` · v${ver}`
    }).catch(() => {})
  }

  document.addEventListener('click', async e => {
    const copyBtn = e.target.closest('[data-copy]')
    if (!copyBtn) return
    const value = copyBtn.getAttribute('data-copy') || ''
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    copyBtn.textContent = COPY_LABEL.done
    copyBtn.classList.add('is-copied')
    clearTimeout(copyBtn._timer)
    copyBtn._timer = setTimeout(() => {
      copyBtn.textContent = COPY_LABEL.idle
      copyBtn.classList.remove('is-copied')
    }, 1800)
  })
})()
