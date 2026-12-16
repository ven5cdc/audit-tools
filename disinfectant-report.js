(() => {
  'use strict'

  function connect({ byId, element, link, labelUrl, normalizeRegistration, getClaims, snapshotDate, openLookup }) {
    const storageKey = 'disinfectant-facility-report.v1:' + new URL('.', location.href).pathname
    const selector = byId('report-facility')
    const report = byId('facility-report-content')
    const status = byId('facility-report-status')
    const exportButton = byId('export-facility-report')
    const printButton = byId('print-facility-report')
    const dialog = byId('facility-product-dialog')
    const form = byId('facility-product-form')
    const facilityField = byId('facility-product-facility')
    const nameField = byId('facility-product-name')
    const notesField = byId('facility-product-notes')
    const editorError = byId('facility-product-error')
    const submit = byId('save-facility-product')
    const facilityKey = name => name.trim().toLowerCase()
    const matches = (row, facility, full) => facilityKey(row.facility) === facilityKey(facility) && row.registration === full
    let saved = { facility: '', products: [] }
    let activeFacility = ''
    let storageError = false
    let editor

    function read() {
      const raw = localStorage.getItem(storageKey)
      if (!raw) return { facility: '', products: [] }
      const data = JSON.parse(raw)
      if (typeof data?.facility !== 'string' || !Array.isArray(data.products) || data.products.some(row =>
        typeof row?.facility !== 'string' || typeof row?.name !== 'string' || typeof row?.notes !== 'string'
        || typeof row?.registration !== 'string' || normalizeRegistration(row.registration)?.full !== row.registration)) {
        throw new Error('Unsupported facility report')
      }
      return data
    }

    function load() {
      try {
        saved = read()
        storageError = false
      } catch {
        storageError = true
      }
    }

    async function update(change) {
      const write = () => {
        const current = read()
        const result = change(current)
        if (result) localStorage.setItem(storageKey, JSON.stringify(current))
        saved = current
        return result
      }
      return navigator.locks ? navigator.locks.request(storageKey, write) : write()
    }

    const facilities = () => [...new Map(saved.products.map(row => [facilityKey(row.facility), row.facility])).values()]
      .sort((a, b) => a.localeCompare(b))
    const reportRows = () => saved.products.filter(row => facilityKey(row.facility) === facilityKey(activeFacility))
      .sort((a, b) => a.name.localeCompare(b.name) || a.registration.localeCompare(b.registration, 'en', { numeric: true }))

    function claimText(registration) {
      if (!snapshotDate) return 'EPA snapshot unavailable'
      const claims = getClaims(registration.primary)
      const names = claims.pathogens.map(({ name, rows }) =>
        name + ' (' + [...new Set(rows.map(({ list }) => 'List ' + list.id))].join(', ') + ')')
      if (claims.emerging.length) names.push('Emerging virus eligibility (List Q)')
      return names.join(' · ') || 'No match in this EPA snapshot'
    }

    function action(text, run) {
      const button = element('button', text, 'button')
      button.type = 'button'
      button.addEventListener('click', run)
      return button
    }

    function reportCard(row) {
      const registration = normalizeRegistration(row.registration)
      const card = element('article', '', 'disinfectant-product')
      card.append(element('h3', row.name), element('p', 'EPA Reg. No. ' + row.registration, 'disinfectant-help'),
        element('p', claimText(registration), 'disinfectant-claim'))
      if (row.notes) {
        const notes = element('div', '', 'facility-report-notes')
        notes.append(element('h4', 'Areas in use and notes'), element('p', row.notes))
        card.append(notes)
      }
      const actions = element('div', '', 'facility-card-actions')
      actions.append(action('Open lookup', () => openLookup(row.registration)),
        action('Edit notes', event => open(registration, row.name, event.currentTarget, row)),
        link('EPA label records ↗', labelUrl(registration.primary)))
      card.append(actions)
      return card
    }

    function render() {
      const choices = facilities()
      activeFacility = choices.find(name => facilityKey(name) === facilityKey(activeFacility))
        ?? choices.find(name => facilityKey(name) === facilityKey(saved.facility)) ?? choices[0] ?? ''
      selector.replaceChildren(...choices.map(name => {
        const option = element('option', name)
        option.value = name
        return option
      }))
      selector.disabled = !choices.length
      selector.value = activeFacility
      const rows = reportRows()
      exportButton.disabled = printButton.disabled = !rows.length
      report.replaceChildren()
      if (storageError) {
        report.append(element('p', 'This browser could not open the saved facility report.', 'disinfectant-error'))
      }
      if (!rows.length) {
        report.append(element('p', 'Look up a product and choose Add to facility report.', 'disinfectant-status'))
        return
      }
      const header = element('header', '', 'disinfectant-summary facility-print-heading')
      header.append(element('h2', activeFacility),
        element('p', rows.length + (rows.length === 1 ? ' product' : ' products'), 'disinfectant-help'))
      if (snapshotDate) header.append(element('p', 'EPA tables checked ' + snapshotDate + '.', 'disinfectant-help'))
      const grid = element('div', '', 'disinfectant-grid')
      grid.append(...rows.map(reportCard))
      report.append(header, grid)
    }

    function fillEntry() {
      const original = saved.products.find(row => matches(row, facilityField.value, editor.registration.full))
      editor.original = original
      editor.loadedFacility = facilityKey(facilityField.value)
      nameField.value = original?.name ?? editor.defaultName
      notesField.value = original?.notes ?? ''
      byId('facility-product-title').textContent = original ? 'Edit facility report entry' : 'Add to facility report'
      byId('remove-facility-product').hidden = !original
    }

    function open(registration, name, trigger, row) {
      load()
      if (storageError) {
        status.textContent = 'This browser could not open the facility report.'
        return
      }
      editor = { registration, defaultName: name, trigger }
      form.reset()
      editorError.textContent = ''
      facilityField.readOnly = Boolean(row)
      facilityField.value = row?.facility ?? (activeFacility || saved.facility)
      byId('report-facility-choices').replaceChildren(...facilities().map(name => element('option', name)))
      byId('facility-product-registration').textContent = 'EPA Reg. No. ' + registration.full
      fillEntry()
      dialog.showModal()
      if (facilityField.value) notesField.focus()
    }

    async function saveOrRemove(remove) {
      refreshEditorFacility()
      const facility = facilityField.value.trim()
      const name = nameField.value.trim()
      const notes = notesField.value.trim()
      if (!remove && (!facility || !name)) {
        editorError.textContent = 'Enter the facility and product name.'
        return
      }
      const { registration, original } = editor
      submit.disabled = byId('remove-facility-product').disabled = true
      try {
        const success = await update(current => {
          const index = current.products.findIndex(row => matches(row, facility, registration.full))
          if (JSON.stringify(current.products[index]) !== JSON.stringify(original)) return false
          if (remove) {
            current.products.splice(index, 1)
          } else {
            const existingFacility = current.products.find(row => facilityKey(row.facility) === facilityKey(facility))?.facility
            const entry = { facility: existingFacility ?? facility, registration: registration.full, name, notes }
            if (index < 0) current.products.push(entry)
            else current.products[index] = entry
            current.facility = entry.facility
          }
          return true
        })
        if (!success) {
          fillEntry()
          editorError.textContent = 'The entry changed in another tab. Review the latest notes and try again.'
          return
        }
        activeFacility = facility
        storageError = false
        dialog.close()
        render()
        status.textContent = remove ? 'Product removed from the facility report.' : 'Saved to the facility report for ' + facility + '.'
        if (!remove && byId('facility-report-view').hidden) {
          status.append(' ', action('View facility report', () => {
            document.querySelector('[aria-controls="facility-report-view"]').click()
            byId('facility-report-title').scrollIntoView({ block: 'start' })
          }))
        }
      } catch {
        editorError.textContent = 'The report could not be saved in this browser.'
      } finally {
        submit.disabled = byId('remove-facility-product').disabled = false
      }
    }

    function refreshEditorFacility() {
      if (editor.loadedFacility === facilityKey(facilityField.value)) return
      editorError.textContent = ''
      const name = nameField.value
      const notes = notesField.value
      const nameChanged = name !== (editor.original?.name ?? editor.defaultName)
      const notesChanged = notes !== (editor.original?.notes ?? '')
      fillEntry()
      if (nameChanged) nameField.value = name
      if (notesChanged) {
        const otherNotes = notesField.value
        notesField.value = otherNotes && otherNotes !== notes && notes ? otherNotes + '\n\n' + notes : notes || otherNotes
      }
    }
    facilityField.addEventListener('change', refreshEditorFacility)
    form.addEventListener('submit', event => {
      event.preventDefault()
      if (!submit.disabled) void saveOrRemove(false)
    })
    byId('remove-facility-product').addEventListener('click', () => {
      if (editor.original && window.confirm('Remove this product and its notes from the facility report?')) void saveOrRemove(true)
    })
    byId('cancel-facility-product').addEventListener('click', () => dialog.close())
    dialog.addEventListener('cancel', event => {
      if (submit.disabled) event.preventDefault()
    })
    dialog.addEventListener('close', () => {
      const target = editor.trigger?.isConnected ? editor.trigger : selector
      target.focus({ preventScroll: true })
    })
    selector.addEventListener('change', () => {
      activeFacility = selector.value
      render()
    })
    printButton.addEventListener('click', () => window.print())
    exportButton.addEventListener('click', async () => {
      const facility = activeFacility
      const rows = reportRows()
      if (!rows.length) return
      exportButton.disabled = true
      try {
        const workbook = await RoundsWorkbook.table({
          notes: ['Facility disinfectant report', facility, snapshotDate ? 'EPA tables checked ' + snapshotDate : 'EPA snapshot unavailable'],
          headers: ['Facility', 'Product', 'EPA Reg. No.', 'Pathogens and EPA lists', 'Areas in use and notes', 'EPA label records'],
          rows: rows.map(row => {
            const registration = normalizeRegistration(row.registration)
            return [row.facility, row.name, row.registration, claimText(registration), row.notes, labelUrl(registration.primary)]
          }),
          widths: [26, 37, 19, 58, 55, 48],
        })
        const url = URL.createObjectURL(workbook)
        const download = element('a')
        download.href = url
        download.download = 'disinfectant-report-' + (facility.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'facility') + '.xlsx'
        document.body.append(download)
        download.click()
        download.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        status.textContent = 'Facility report downloaded.'
      } catch {
        status.textContent = 'The Excel report could not be created. Try again.'
      } finally {
        exportButton.disabled = !reportRows().length
      }
    })
    window.addEventListener('storage', event => {
      if (event.key !== storageKey && event.key !== null) return
      load()
      render()
    })
    load()
    render()
    return { open, render }
  }

  globalThis.DisinfectantReport = { connect }
})()
