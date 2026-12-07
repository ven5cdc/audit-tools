(() => {
  'use strict'

  const maxDraftLength = 1900
  const clean = text => text.trim().replace(/\s+/g, ' ')
  const mailLink = (subject, body) => `mailto:?${new URLSearchParams({
    subject, body: body.replaceAll('\n', '\r\n'),
  }).toString().replaceAll('+', '%20')}`

  function reportLines(table) {
    const headers = [...table.tHead.rows[0].cells].slice(1).map(cell => clean(cell.textContent))
    return [...table.tBodies[0].rows].map(row => {
      const [name, ...values] = [...row.cells].map(cell => clean(cell.textContent))
      const results = values.flatMap((value, index) => {
        const label = headers[index]
        if (!value || value === '—' || (label === 'Status' && value === 'Reportable')) return []
        return [`${label}: ${value}`]
      })
      return `${name} · ${results.join(' | ')}`
    })
  }

  function prepareDraft(subject, details, lines) {
    const heading = [subject, ...details.map(clean)]
    const fullText = [...heading, '', ...lines].join('\n')
    const fullLink = mailLink(subject, fullText)
    if (fullLink.length <= maxDraftLength) return { fullText, link: fullLink, abbreviated: '' }

    function partialLink(context, count) {
      return mailLink(subject, [
        ...context, '', ...lines.slice(0, count), '',
        ...(count < lines.length ? [`Additional report rows omitted: ${lines.length - count}.`] : []),
      ].join('\n'))
    }

    const context = partialLink(heading, 0).length <= maxDraftLength ? heading : [subject]
    let count = 0
    let link = partialLink(context, count)
    for (let next = 1; next <= lines.length; next++) {
      const candidate = partialLink(context, next)
      if (candidate.length > maxDraftLength) break
      link = candidate
      count = next
    }
    const abbreviated = context === heading
      ? `The email draft includes ${count} of ${lines.length} rows. Copy the report to include every row.`
      : 'The email draft uses a shorter summary. Copy the report to include all filters and rows.'
    return { fullText, link, abbreviated }
  }

  function open({ subject, details, table, trigger }) {
    if (!table?.tBodies[0]?.rows.length) return
    const { fullText, link, abbreviated } = prepareDraft(subject, details, reportLines(table))
    const dialog = document.createElement('dialog')
    dialog.className = 'email-report-dialog'
    dialog.setAttribute('aria-labelledby', 'email-report-title')
    dialog.setAttribute('aria-describedby', 'email-report-help')
    dialog.innerHTML = `
      <h2 id="email-report-title" tabindex="-1" autofocus>Email results</h2>
      <p id="email-report-help">Open a draft in your email app or copy the report into a message.</p>
      <p class="email-abbreviated" hidden></p>
      <label for="email-report-text">Report text</label>
      <textarea id="email-report-text" rows="10" readonly></textarea>
      <div class="email-dialog-actions">
        <button type="button" class="button" id="email-close">Close</button>
        <button type="button" class="button" id="email-copy">Copy report</button>
        <a class="button primary" id="email-open">Open email draft</a>
      </div>
      <p class="email-copy-status" role="status"></p>`
    const text = dialog.querySelector('#email-report-text')
    text.value = fullText
    text.setSelectionRange(0, 0)
    dialog.querySelector('#email-open').href = link
    const notice = dialog.querySelector('.email-abbreviated')
    notice.textContent = abbreviated
    notice.hidden = !abbreviated
    dialog.querySelector('#email-close').addEventListener('click', () => dialog.close())
    dialog.querySelector('#email-copy').addEventListener('click', async () => {
      const status = dialog.querySelector('.email-copy-status')
      try {
        await navigator.clipboard.writeText(fullText)
        status.textContent = 'Report copied.'
      } catch {
        text.focus()
        text.select()
        status.textContent = 'Report selected. Use your device’s Copy command.'
      }
    })
    dialog.addEventListener('close', () => {
      dialog.remove()
      const currentTrigger = document.getElementById(trigger.id)
      currentTrigger?.focus({ preventScroll: true })
    })
    document.body.append(dialog)
    dialog.showModal()
  }

  globalThis.ReportEmail = { open }
})()
