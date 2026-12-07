(() => {
  'use strict'

  function open({ message, keep, trigger, reset }) {
    const dialog = document.createElement('dialog')
    dialog.setAttribute('aria-labelledby', 'audit-reset-title')
    dialog.setAttribute('aria-describedby', 'audit-reset-message')
    dialog.innerHTML = `
      <h2 id="audit-reset-title">Reset audit data?</h2>
      <p id="audit-reset-message"></p>
      <p id="audit-reset-keep"></p>
      <div class="dialog-actions">
        <button type="button" class="button" id="audit-reset-cancel" autofocus>Cancel</button>
        <button type="button" class="button danger" id="audit-reset-confirm">Reset audit data</button>
      </div>`
    dialog.querySelector('#audit-reset-message').textContent = message
    dialog.querySelector('#audit-reset-keep').textContent = keep
    const cancel = dialog.querySelector('#audit-reset-cancel')
    const confirm = dialog.querySelector('#audit-reset-confirm')
    cancel.addEventListener('click', () => dialog.close())
    dialog.addEventListener('cancel', event => {
      if (confirm.disabled) event.preventDefault()
    })
    confirm.addEventListener('click', async () => {
      cancel.disabled = true
      confirm.disabled = true
      try {
        await reset()
      } finally {
        dialog.close()
      }
    })
    dialog.addEventListener('close', () => {
      dialog.remove()
      const focusTarget = document.getElementById(trigger.id) ?? document.querySelector('main')
      focusTarget?.focus({ preventScroll: true })
    })
    document.body.append(dialog)
    dialog.showModal()
  }

  globalThis.AuditReset = { open }
})()
