'use strict'

;(() => {
  const root = 'https://ven5cdc.github.io/audit-tools/'
  const here = location.origin + location.pathname
  if (window !== top || !here.startsWith(root)) return
  const directory = here === root || here === root + 'index.html'
  const key = 'audit-tools:exclude-openings'
  const id = 'G-E90BRV8P0M'
  let frame, timeout
  let attempted = false
  let preferenceError = false

  const notice = document.createElement('footer')
  notice.id = 'usage-settings'
  notice.innerHTML = `
    <p>We use Google Analytics and temporary cookies to count tool openings. Google receives browser and connection details. We exclude audit entries, photos and searches. <a href="https://policies.google.com/technologies/partner-sites" rel="noreferrer" target="_blank">How Google uses this information</a></p>
    <label><input type="checkbox" autocomplete="off">Exclude this browser from future counts</label>
    <span role="status"></span>`
  const checkbox = notice.querySelector('input')
  const status = notice.querySelector('[role="status"]')
  const container = directory ? document.querySelector('.home') : document.body
  container.append(notice)

  // Clear only the two cookies scoped to the short-lived analytics document.
  function clearCookies(doc) {
    try {
      for (const name of ['ipt_ga', 'ipt_ga_' + id.slice(2)]) {
        doc.cookie = name + '=; Max-Age=0; Path=/audit-tools/usage.html; SameSite=Strict; Secure'
      }
    } catch { /* Browser privacy settings can prevent cookie access. */ }
  }

  function stop() {
    clearTimeout(timeout)
    if (frame) {
      try {
        frame.contentWindow['ga-disable-' + id] = true
        clearCookies(frame.contentDocument)
      } catch { /* A content blocker may have replaced the document. */ }
      frame.remove()
      frame = null
    }
    clearCookies(document)
  }

  function update() {
    if (preferenceError) return
    const privateMode = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1'
    let unavailable = false
    let excluded = true
    try {
      excluded = privateMode || localStorage.getItem(key) === 'yes'
    } catch { unavailable = true }
    checkbox.checked = excluded
    checkbox.disabled = Boolean(privateMode || unavailable)
    status.textContent = checkbox.disabled ? 'Counting is off in this browser.' : ''
    if (excluded) {
      stop()
      return
    }
    if (directory || attempted || document.visibilityState !== 'visible' || document.prerendering || navigator.webdriver) return
    attempted = true
    stop()
    frame = document.createElement('iframe')
    frame.id = 'tool-opening'
    frame.hidden = true
    frame.title = 'Tool opening count'
    frame.dataset.measurement = id
    frame.referrerPolicy = 'no-referrer'
    // Where supported, the helper also gets an ephemeral storage partition.
    frame.credentialless = true
    frame.src = './usage.html'
    frame.addEventListener('tag-ready', () => {
      clearTimeout(timeout)
      timeout = setTimeout(stop, 2300)
    }, { once: true })
    timeout = setTimeout(stop, 8000)
    document.body.append(frame)
  }

  checkbox.addEventListener('change', () => {
    try {
      if (checkbox.checked) localStorage.setItem(key, 'yes')
      else localStorage.removeItem(key)
    } catch {
      preferenceError = true
      stop()
      checkbox.disabled = true
      checkbox.checked = true
      status.textContent = 'Counting stopped on this page. Your browser could not save this choice.'
      return
    }
    update()
  })
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) update()
  })
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', update)
  document.addEventListener('visibilitychange', update)
  document.addEventListener('prerenderingchange', update)
  update()
})()
