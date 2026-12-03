// Keep bookmarks to views from the first release working.
function openAuditBookmark() {
  if (['#audit', '#reports', '#settings'].includes(location.hash)) {
    location.replace(`./hand-hygiene-audit.html${location.hash}`)
  }
}

window.addEventListener('hashchange', openAuditBookmark)
openAuditBookmark()
