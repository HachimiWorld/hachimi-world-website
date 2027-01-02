// /account/unsubscribe/?token=<token>: view, unsubscribe, or restore email notification categories.
(() => {
  const API = 'https://api.hachimi.world'
  const params = new URLSearchParams(location.search)
  const langParam = params.get('lang')?.toLowerCase()
  const LANG = langParam === 'zh' ? 'zh'
    : langParam === 'en' ? 'en'
    : (navigator.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en'

  const T = {
    zh: {
      pageTitle: '邮件通知管理',
      scopeName_activity_digest: '社区互动邮件',
      scopeName_comment: '评论邮件',
      scopeName_reply: '回复邮件',
      scopeName_mention: '@ 提及邮件',
      scopeName_like: '收到的赞邮件',
      scopeName_follow: '新粉丝邮件',
      scopeName_campaign: '社区动态与精选邮件',
      scopeNameFallback: '此类邮件',
      unsubscribeAction: name => `退订「${name}」`,
      resubscribeAction: name => `恢复接收「${name}」`,
      statusUnsubscribed: name => `已退订「${name}」。如需重新接收，可随时点击下方按钮或开启对应开关。`,
      statusSaved: '设置已保存。',
      saving: '正在保存……',
      saveFailed: '保存失败，请稍后重试',
    },
    en: {
      pageTitle: 'Email notifications',
      label: 'Email notifications',
      loadingTitle: 'Loading notification settings',
      loadingText: 'Please wait…',
      title: 'Email notification settings',
      intro: 'Unsubscribe from this email category in one click, or adjust each category individually.',
      allCategories: 'Email categories',
      catCommentTitle: 'Comments',
      catCommentDesc: 'When someone comments on your works, moments, or posts',
      catReplyTitle: 'Replies',
      catReplyDesc: 'When someone replies to your comments',
      catMentionTitle: 'Mentions',
      catMentionDesc: 'When someone mentions you in a comment or moment',
      catLikeTitle: 'Likes',
      catLikeDesc: 'When your works receive likes',
      catFollowTitle: 'New followers',
      catFollowDesc: 'When someone follows you',
      catCampaignTitle: 'Community updates and highlights',
      catCampaignDesc: 'Major feature updates and curated community highlights',
      securityNote: 'Account security emails (such as verification codes and email change alerts) and submission review notices are not affected.',
      loadErrTitle: 'Unable to load settings',
      loadErrText: 'Please check your connection and try again.',
      retry: 'Retry',
      invalidTitle: 'Invalid or expired link',
      invalidText: 'This unsubscribe link is invalid or has expired. You can also sign in to Hachimi World and manage notifications under Settings → Account → Notifications.',
      openSettings: 'Open notification settings in web app',
      web: 'Web app',
      scopeName_activity_digest: 'Community activity emails',
      scopeName_comment: 'Comments',
      scopeName_reply: 'Replies',
      scopeName_mention: 'Mentions',
      scopeName_like: 'Likes',
      scopeName_follow: 'New followers',
      scopeName_campaign: 'Community updates and highlights',
      scopeNameFallback: 'these emails',
      unsubscribeAction: name => `Unsubscribe from ${name}`,
      resubscribeAction: name => `Resubscribe to ${name}`,
      statusUnsubscribed: name => `You are unsubscribed from ${name}. You can re-enable it below at any time.`,
      statusSaved: 'Settings saved.',
      saving: 'Saving…',
      saveFailed: 'Unable to save changes. Please try again later',
    },
  }
  const t = key => T[LANG][key] ?? T.zh[key]

  if (LANG === 'en') {
    document.documentElement.lang = 'en'
    document.title = 'Hachimi World · ' + t('pageTitle')
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const text = T.en[el.dataset.i18n]
      if (typeof text === 'string') el.textContent = text
    })
  }

  const showState = state => {
    document.querySelectorAll('[data-state]').forEach(el => {
      el.hidden = el.dataset.state !== state
    })
  }

  const token = new URLSearchParams(location.search).get('token')?.trim()
  if (!token) {
    showState('invalid')
    return
  }

  const primaryBtn = document.getElementById('primary-action')
  const statusBanner = document.getElementById('status-banner')
  const errorEl = document.getElementById('error')
  const retryBtn = document.getElementById('retry-btn')
  const inputs = Object.fromEntries(
    Array.from(document.querySelectorAll('input[data-category]')).map(el => [el.dataset.category, el])
  )

  let currentScope = 'activity_digest'
  /** @type {Array<{ category: string, group?: string | null, enabled: boolean }>} */
  let currentItems = []
  let busy = false

  const itemsByCategory = () => new Map(currentItems.map(it => [it.category, it]))

  const scopeKeys = scope => {
    const matched = currentItems
      .filter(it => it.category === scope || it.group === scope)
      .map(it => it.category)
    return matched.length > 0 ? matched : currentItems.map(it => it.category)
  }

  const scopeDisplayName = scope => t(`scopeName_${scope}`) || t('scopeNameFallback')

  const isScopeEnabled = () => {
    const byCat = itemsByCategory()
    return scopeKeys(currentScope).some(k => Boolean(byCat.get(k)?.enabled))
  }

  const setError = msg => {
    errorEl.textContent = msg || ''
    errorEl.hidden = !msg
  }

  const setStatus = (msg, tone) => {
    if (!msg) {
      statusBanner.hidden = true
      statusBanner.textContent = ''
      delete statusBanner.dataset.tone
      return
    }
    statusBanner.textContent = msg
    if (tone) statusBanner.dataset.tone = tone
    else delete statusBanner.dataset.tone
    statusBanner.hidden = false
  }

  const renderControls = statusNotice => {
    const byCat = itemsByCategory()
    Object.entries(inputs).forEach(([key, input]) => {
      const item = byCat.get(key)
      const row = input.closest('.pref-item')
      if (!item) {
        if (row) row.hidden = true
        return
      }
      if (row) row.hidden = false
      input.checked = Boolean(item.enabled)
      input.disabled = busy
    })

    const name = scopeDisplayName(currentScope)
    const active = isScopeEnabled()
    primaryBtn.disabled = busy
    if (active) {
      primaryBtn.className = 'btn btn-accent account-submit'
      primaryBtn.textContent = busy ? t('saving') : t('unsubscribeAction')(name)
      setStatus(statusNotice || null, statusNotice ? 'accent' : null)
    } else {
      primaryBtn.className = 'btn btn-ghost account-submit'
      primaryBtn.textContent = busy ? t('saving') : t('resubscribeAction')(name)
      setStatus(t('statusUnsubscribed')(name), 'accent')
    }
  }

  const applyUpdates = async (updates, showSavedNotice) => {
    if (busy) return
    busy = true
    setError(null)
    const snapshot = currentItems.map(it => ({ ...it }))
    currentItems = currentItems.map(it =>
      Object.prototype.hasOwnProperty.call(updates, it.category)
        ? { ...it, enabled: Boolean(updates[it.category]) }
        : it
    )
    renderControls()

    try {
      const items = Object.entries(updates).map(([category, enabled]) => ({
        category,
        enabled: Boolean(enabled),
      }))
      const resp = await fetch(`${API}/email/update_preferences_by_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, items }),
      })
      const body = await resp.json()
      if (body.ok && Array.isArray(body.data?.items)) {
        currentScope = body.data.scope || currentScope
        currentItems = body.data.items
        busy = false
        renderControls(showSavedNotice ? t('statusSaved') : null)
      } else if (body.data?.code === 'invalid_token') {
        busy = false
        showState('invalid')
      } else {
        currentItems = snapshot
        busy = false
        renderControls()
        setError(t('saveFailed'))
      }
    } catch {
      currentItems = snapshot
      busy = false
      renderControls()
      setError(t('saveFailed'))
    }
  }

  primaryBtn.addEventListener('click', () => {
    const nextVal = !isScopeEnabled()
    const updates = {}
    scopeKeys(currentScope).forEach(k => { updates[k] = nextVal })
    applyUpdates(updates, nextVal)
  })

  Object.entries(inputs).forEach(([key, input]) => {
    input.addEventListener('change', () => {
      applyUpdates({ [key]: input.checked }, true)
    })
  })

  const loadPreferences = async () => {
    showState('loading')
    setError(null)
    try {
      const resp = await fetch(`${API}/email/preferences_by_token?token=${encodeURIComponent(token)}`)
      const body = await resp.json()
      if (body.ok && Array.isArray(body.data?.items)) {
        currentScope = body.data.scope || 'activity_digest'
        currentItems = body.data.items
        renderControls()
        showState('ready')
      } else if (body.data?.code === 'invalid_token') {
        showState('invalid')
      } else {
        showState('load-error')
      }
    } catch {
      showState('load-error')
    }
  }

  retryBtn.addEventListener('click', loadPreferences)
  loadPreferences()
})()
