// Keep bookmarks to views from the first release working.
if (['#audit', '#reports', '#settings'].includes(location.hash)) {
  location.replace(`./hand-hygiene-audit.html${location.hash}`)
}
