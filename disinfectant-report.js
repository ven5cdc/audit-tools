(() => {
  'use strict'

  function connect({ byId, element, link, labelUrl, normalizeRegistration, getClaims, snapshotDate, openLookup }) {
    const storageKey = 'disinfectant-facility-report.v1:' + new URL('.', location.href).pathname
    const selector = byId('report-facility')
    const wardSelector = byId('report-ward')
    const report = byId('facility-report-content')
    const status = byId('facility-report-status')
    const exportButton = byId('export-facility-report')
    const printButton = byId('print-facility-report')
    const dialog = byId('facility-product-dialog')
    const form = byId('facility-product-form')
    const facilityField = byId('facility-product-facility')
    const nameField = byId('facility-product-name')
    const notesField = byId('facility-product-notes')
    const wardField = byId('new-report-ward')
    const wardChoices = byId('facility-product-wards')
    const editorError = byId('facility-product-error')
    const submit = byId('save-facility-product')
    const facilityKey = name => name.trim().toLowerCase()
    const wardValue = name => 'ward:' + name.trim().toLowerCase()
    const matches = (row, facility, full) => facilityKey(row.facility) === facilityKey(facility) && row.registration === full
    let saved = { facility: '', products: [] }
    let activeFacility = ''
    let activeWard = ''
    let storageError = false
    let editor

    function read() {
      const raw = localStorage.getItem(storageKey)
      if (!raw) return { facility: '', products: [] }
      const data = JSON.parse(raw)
      if (typeof data?.facility !== 'string' || !Array.isArray(data.products) || data.products.some(row =>
        typeof row?.facility !== 'string' || typeof row?.name !== 'string' || typeof row?.notes !== 'string'
        || typeof row?.registration !== 'string' || normalizeRegistration(row.registration)?.full !== row.registration
        || (row.wards !== undefined && (!Array.isArray(row.wards) || row.wards.some(ward => typeof ward !== 'string' || !ward.trim()))))) {
        throw new Error('Unsupported facility report')
      }
      return { ...data, products: data.products.map(row => ({ ...row, wards: row.wards ?? [] })) }
    }

    function load() {
      try {
        saved = read()
        storageError = false
      } catch {
        storageError = true
        saved = { facility: '', products: [] }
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
    const facilityRows = facility => saved.products.filter(row => facilityKey(row.facility) === facilityKey(facility))
    const facilityWards = facility => [...new Map(facilityRows(facility).flatMap(row => row.wards.map(ward => [wardValue(ward), ward]))).values()]
      .sort((a, b) => a.localeCompare(b))
    const inWard = row => !activeWard || (activeWard === 'unassigned'
      ? !row.wards.length : row.wards.some(ward => wardValue(ward) === activeWard))
    const reportRows = () => facilityRows(activeFacility)
      .filter(inWard)
      .sort((a, b) => a.name.localeCompare(b.name) || a.registration.localeCompare(b.registration, 'en', { numeric: true }))

    function choice(value, label) {
      const option = element('option', label)
      option.value = value
      return option
    }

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
      const wards = element('div', '', 'facility-report-notes')
      wards.append(element('h4', 'Wards or areas in use'), element('p', row.wards.join(', ') || 'Unassigned'))
      card.append(wards)
      if (row.notes) {
        const notes = element('div', '', 'facility-report-notes')
        notes.append(element('h4', 'Additional notes'), element('p', row.notes))
        card.append(notes)
      }
      const actions = element('div', '', 'facility-card-actions')
      actions.append(action('Open lookup', () => openLookup(row.registration)),
        action('Edit entry', event => open(registration, row.name, event.currentTarget, row)),
        link('EPA label records ↗', labelUrl(registration.primary)))
      card.append(actions)
      return card
    }

    function render() {
      const choices = facilities()
      activeFacility = choices.find(name => facilityKey(name) === facilityKey(activeFacility))
        ?? choices.find(name => facilityKey(name) === facilityKey(saved.facility)) ?? choices[0] ?? ''
      selector.replaceChildren(...(choices.length ? choices.map(name => choice(name, name)) : [choice('', 'No saved facilities')]))
      selector.disabled = !choices.length
      selector.value = activeFacility
      const rowsAtFacility = facilityRows(activeFacility)
      const wardOptions = facilityWards(activeFacility).map(name => choice(wardValue(name), name))
      if (rowsAtFacility.some(row => !row.wards.length)) wardOptions.push(choice('unassigned', 'Unassigned'))
      if (!wardOptions.some(option => option.value === activeWard)) activeWard = ''
      wardSelector.replaceChildren(choice('', 'All wards and areas'), ...wardOptions)
      wardSelector.value = activeWard
      wardSelector.disabled = !wardOptions.length
      const rows = reportRows()
      exportButton.disabled = printButton.disabled = !rows.length
      report.replaceChildren()
      if (storageError) {
        report.append(element('p', 'This browser could not open the saved facility report.', 'disinfectant-error'))
        return
      }
      if (!rows.length) {
        report.append(element('p', activeWard ? 'No products match this ward or area.' :
          'Look up a product and choose Add to facility report.', 'disinfectant-status'))
        return
      }
      const header = element('header', '', 'disinfectant-summary facility-print-heading')
      header.append(element('h2', activeFacility),
        element('p', rows.length + (rows.length === 1 ? ' product' : ' products'), 'disinfectant-help'))
      if (activeWard) header.append(element('p', 'Ward or area · ' + wardSelector.selectedOptions[0].textContent, 'disinfectant-help'))
      if (snapshotDate) header.append(element('p', 'EPA tables checked ' + snapshotDate + '.', 'disinfectant-help'))
      const grid = element('div', '', 'disinfectant-grid')
      grid.append(...rows.map(reportCard))
      report.append(header, grid)
    }

    function renderWardChoices() {
      const choices = new Map(facilityWards(facilityField.value).map(ward => [wardValue(ward), ward]))
      for (const [value, ward] of editor.wards) choices.set(value, ward)
      wardChoices.replaceChildren(...Array.from(choices, ([value, ward]) => {
        const label = element('label', '', 'ward-choice')
        const checkbox = element('input')
        checkbox.type = 'checkbox'
        checkbox.checked = editor.wards.has(value)
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) editor.wards.set(value, ward)
          else editor.wards.delete(value)
        })
        label.append(checkbox, element('span', ward))
        return label
      }))
    }

    function addWard() {
      const name = wardField.value.trim()
      if (!name) return
      const value = wardValue(name)
      const known = facilityWards(facilityField.value).find(ward => wardValue(ward) === value)
      editor.wards.set(value, known ?? editor.wards.get(value) ?? name)
      wardField.value = ''
      renderWardChoices()
    }

    function fillEntry() {
      editor.loadedFacility = facilityKey(facilityField.value)
      const draft = editor.drafts.get(editor.loadedFacility)
      const original = draft ? draft.original : saved.products.find(row => matches(row, facilityField.value, editor.registration.full))
      editor.original = original
      editor.wards = draft?.wards ?? new Map((original?.wards ?? []).map(ward => [wardValue(ward), ward]))
      wardField.value = draft?.pendingWard ?? ''
      renderWardChoices()
      nameField.value = draft?.name ?? original?.name ?? editor.defaultName
      notesField.value = draft?.notes ?? original?.notes ?? ''
      byId('facility-product-title').textContent = original ? 'Edit facility report entry' : 'Add to facility report'
      byId('remove-facility-product').hidden = !original
    }

    function open(registration, name, trigger, row) {
      load()
      if (storageError) {
        status.textContent = 'This browser could not open the facility report.'
        return
      }
      editor = { registration, defaultName: name, trigger, drafts: new Map() }
      form.reset()
      editorError.textContent = ''
      facilityField.readOnly = Boolean(row)
      facilityField.value = row?.facility ?? (activeFacility || saved.facility)
      byId('report-facility-choices').replaceChildren(...facilities().map(name => element('option', name)))
      byId('facility-product-registration').textContent = 'EPA Reg. No. ' + registration.full
      fillEntry()
      dialog.showModal()
      if (facilityField.value) wardField.focus()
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
      if (!remove) addWard()
      const wards = [...editor.wards.values()]
      submit.disabled = byId('remove-facility-product').disabled = true
      try {
        const success = await update(current => {
          const index = current.products.findIndex(row => matches(row, facility, registration.full))
          if ((remove && index < 0) || JSON.stringify(current.products[index]) !== JSON.stringify(original)) return false
          if (remove) {
            current.products.splice(index, 1)
          } else {
            const existingFacility = current.products.find(row => facilityKey(row.facility) === facilityKey(facility))?.facility
            const entry = { facility: existingFacility ?? facility, registration: registration.full, name, notes, wards }
            if (index < 0) current.products.push(entry)
            else current.products[index] = entry
            current.facility = entry.facility
          }
          return true
        })
        if (!success) {
          render()
          editorError.textContent = 'Another tab changed this entry. Your edits are still here. Copy anything you need, then cancel and reopen the entry to review the saved version.'
          return
        }
        if (facilityKey(activeFacility) !== facilityKey(facility) ||
          (!remove && byId('facility-report-view').hidden && !inWard({ wards }))) activeWard = ''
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
      const next = facilityKey(facilityField.value)
      if (editor.loadedFacility === next) return
      editorError.textContent = ''
      // Drafts live only in this dialog. Never merge two facilities' notes.
      const draft = {
        name: nameField.value, notes: notesField.value, wards: editor.wards,
        pendingWard: wardField.value, original: editor.original,
      }
      editor.drafts.set(editor.loadedFacility, draft)
      if (!editor.loadedFacility && !editor.drafts.has(next)
        && !saved.products.some(row => matches(row, next, editor.registration.full))) {
        editor.drafts.set(next, draft)
        editor.drafts.delete('')
      }
      fillEntry()
    }
    facilityField.addEventListener('change', refreshEditorFacility)
    byId('add-report-ward').addEventListener('click', () => {
      refreshEditorFacility()
      addWard()
      wardField.focus()
    })
    wardField.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return
      event.preventDefault()
      refreshEditorFacility()
      addWard()
    })
    form.addEventListener('submit', event => {
      event.preventDefault()
      if (!submit.disabled) void saveOrRemove(false)
    })
    byId('remove-facility-product').addEventListener('click', () => {
      if (editor.original && window.confirm('Remove this product, its wards, and its notes from the facility report?')) void saveOrRemove(true)
    })
    byId('cancel-facility-product').addEventListener('click', () => dialog.close())
    dialog.addEventListener('cancel', event => {
      if (submit.disabled) event.preventDefault()
    })
    dialog.addEventListener('close', () => {
      const target = editor.trigger?.isConnected ? editor.trigger : selector
      editor.drafts.clear()
      target.focus({ preventScroll: true })
    })
    selector.addEventListener('change', () => {
      activeFacility = selector.value
      activeWard = ''
      render()
    })
    wardSelector.addEventListener('change', () => {
      activeWard = wardSelector.value
      render()
    })
    printButton.addEventListener('click', () => window.print())
    exportButton.addEventListener('click', async () => {
      const facility = activeFacility
      const ward = wardSelector.selectedOptions[0]?.textContent ?? 'All wards and areas'
      const rows = reportRows()
      if (!rows.length) return
      exportButton.disabled = true
      try {
        const workbook = await RoundsWorkbook.table({
          notes: ['Facility disinfectant report', facility, 'Ward or area · ' + ward, snapshotDate ? 'EPA tables checked ' + snapshotDate : 'EPA snapshot unavailable'],
          headers: ['Facility', 'Product', 'EPA Reg. No.', 'Pathogens and EPA lists', 'Wards or areas in use', 'Additional notes', 'EPA label records'],
          rows: rows.map(row => {
            const registration = normalizeRegistration(row.registration)
            return [row.facility, row.name, row.registration, claimText(registration), row.wards.join(', '), row.notes, labelUrl(registration.primary)]
          }),
          widths: [26, 37, 19, 58, 32, 55, 48],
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
