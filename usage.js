'use strict'

// Only the local settings script creates this frame. Never use the parent's
// title, referrer, URL parameters, form fields or stored application data.
function countOpening() {
  const root = 'https://ven5cdc.github.io/audit-tools/'
  if (parent === window || parent !== top || location.href !== root + 'usage.html') return
  const frame = window.frameElement
  if (!frame || frame.id !== 'tool-opening' || !frame.isConnected) return

  const pages = new Map([
    ['hand-hygiene-audit.html', 'Hand Hygiene Audit'],
    ['fluorescent-marker-audit.html', 'Environmental Cleaning Audit'],
    ['disinfectant-lookup.html', 'EPA Disinfectant Lookup'],
    ['isolation-guidelines.html', 'Isolation Precautions Lookup'],
  ])
  const page = parent.location.pathname.split('/').pop()
  if (!pages.has(page) || parent.location.origin + parent.location.pathname !== root + page) return
  const id = frame.dataset.measurement
  if (!/^G-[A-Z0-9]+$/.test(id)) return

  window.dataLayer = []
  function gtag() { window.dataLayer.push(arguments) }
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  })
  gtag('set', {
    cookie_domain: 'none',
    cookie_prefix: 'ipt',
    cookie_path: location.pathname,
    cookie_flags: 'SameSite=Strict;Secure',
    cookie_expires: 0,
    cookie_update: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: root + page,
    page_title: pages.get(page),
    page_referrer: '',
  })
  gtag('js', new Date())
  // The config call sends the single automatic page_view.
  gtag('config', id)
  const tag = document.createElement('script')
  tag.async = true
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
  tag.referrerPolicy = 'no-referrer'
  tag.addEventListener('load', () => frame.dispatchEvent(new Event('tag-ready')))
  document.head.append(tag)
}

countOpening()
