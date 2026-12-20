(() => {
  'use strict'

  const fields = ['facility', 'area', 'room', 'surface', 'type', 'protocol', 'testedOn']
  const numeric = ['before', 'after', 'limit']
  const groupLabels = { area: 'Ward or area', facility: 'Facility', surface: 'Surface', type: 'Cleaning type', testedOn: 'Test date' }
  const columns = ['Tests', 'Within cutoff', 'Above cutoff', 'No cutoff', 'Within cutoff %']
  const definition = 'Within cutoff means the post-cleaning RLU is at or below the limit entered for that test. The percentage uses only tests with a cutoff.'
  const guidance = 'https://www.cdc.gov/healthcare-associated-infections/hcp/cleaning-global/procedures.html'
  const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
  const isRlu = value => Number.isSafeInteger(value) && value >= 0
  const rateText = rate => rate === null ? '—' : percent.format(rate)
  const readingStatus = ({ after, limit }) => limit === null ? 'No cutoff' : after <= limit ? 'Within cutoff' : 'Above cutoff'
  const values = row => [row.tests, row.within, row.above, row.unscored]
  const locationText = row => [row.facility, row.area, row.room].filter(Boolean).join(' · ')
  const present = value => value ?? '—'
  const emptyNumbers = () => ({ before: '', after: '', limit: '' })

  function validReading(row, validDay) {
    return row && ['id', ...fields].every(field => typeof row[field] === 'string')
      && Boolean(row.id && row.facility && row.area && row.surface && row.type)
      && validDay(row.testedOn) && isRlu(row.after)
      && (row.before === null || isRlu(row.before)) && (row.limit === null || isRlu(row.limit))
  }

  function totals(rows) {
    let within = 0
    let above = 0
    for (const row of rows) {
      if (row.limit !== null) {
        if (row.after <= row.limit) within++
        else above++
      }
    }
    return {
      tests: rows.length, within, above, unscored: rows.length - within - above,
      rate: within + above > 0 ? within / (within + above) : null,
    }
  }

  function connect({
    main, workspace, change, render, notify, heading, html, option, options, key, distinct,
    savedLocations, customSurfaces, presets, cleaningTypes, makeId, today, validDay, isExample, blocked, wardField, locationSuggestions,
  }) {
    const rows = () => workspace().atpEntries
    const newFilters = () => ({ group: 'area', facility: '', area: '', from: '', to: '' })
    const freshDraft = () => {
      const locations = workspace().locations
      const last = rows().at(-1)
      // Historical tests remain in reports even after the shortcut has been removed.
      const recent = last && locations.some(place =>
        key(place.facility, place.area, place.room ?? '') === key(last.facility, last.area, last.room)
      ) ? last : null
      const location = recent ?? locations.at(-1)
      return {
        facility: location?.facility ?? '', area: location?.area ?? '', room: location?.room ?? '',
        type: recent?.type ?? 'Unspecified', surface: '', protocol: recent?.protocol ?? '',
        testedOn: today(), ...emptyNumbers(),
      }
    }
    let draft = freshDraft()
    let filters = newFilters()
    let original = null
    let showReadings = false
    let saving = false
    let addingWard = false
    let addingSurface = false

    function resetSelections() {
      draft = freshDraft()
      filters = newFilters()
      original = null
      showReadings = false
      addingWard = false
      addingSurface = false
    }

    function exampleReadings() {
      return [80, 175, 100, 0, 220, 135].map((after, index) => ({
        id: makeId(), facility: 'Example Care Center', area: index < 3 ? 'East wing' : 'West wing',
        room: '', surface: presets[index], type: 'Routine', protocol: 'Example meter and protocol',
        testedOn: today(), before: index === 0 ? 250 : null, after, limit: index === 5 ? null : 100,
      }))
    }

    function selectFacility(facility, area = '') {
      Object.assign(draft, { facility, area, room: '' })
      addingWard = false
    }

    function clearLocation(matches, affectedFields) {
      if (original || !matches(draft)) return
      for (const field of affectedFields) draft[field] = ''
      if (affectedFields.includes('area')) addingWard = false
    }

    function clearSurfaceChoice(keep) {
      if (!original && !keep(draft.surface)) {
        draft.surface = ''
        addingSurface = false
      }
    }

    function textField(name, label, choices, required = false) {
      return `<div class="field"><label for="atp-${name}">${label}</label>
        <input id="atp-${name}" name="${name}" value="${html(draft[name])}" maxlength="80" autocomplete="off"
          ${choices ? `list="atp-choice-${name}"` : ''}${required ? ' required' : ''}>
        ${choices ? `<datalist id="atp-choice-${name}">${options(choices)}</datalist>` : ''}</div>`
    }

    function numberField(name, label, required = false, help = '') {
      return `<div class="field"><label for="atp-${name}">${label}</label>
        <input id="atp-${name}" name="${name}" type="number" inputmode="numeric" min="0" step="1" max="${Number.MAX_SAFE_INTEGER}"
          value="${html(draft[name])}"${required ? ' required' : ''}${help ? ` aria-describedby="atp-${name}-help"` : ''}>
        ${help ? `<small id="atp-${name}-help">${help}</small>` : ''}</div>`
    }

    function facilityPicker(facilities) {
      if (!facilities.length) return textField('facility', 'Facility', null, true)
      const choices = distinct([...facilities, draft.facility]).filter(Boolean)
      return `<div class="field"><label for="atp-facility">Facility</label>
        <select id="atp-facility" name="facility" required>
          ${option('', 'Choose a facility', draft.facility)}${options(choices, draft.facility)}
        </select></div>`
    }

    function surfacePicker() {
      const choices = distinct([...presets, ...workspace().surfaces])
      const picked = choices.find(surface => key(surface) === key(draft.surface))
      const useCustom = addingSurface || Boolean(draft.surface && !picked)
      const value = useCustom ? 'custom' : picked ? JSON.stringify(picked) : ''
      return `<div class="field" id="atp-surface-field"><label for="atp-surface">Surface</label>
        <select id="atp-surface" data-atp-surface-picker required>
          ${option('', 'Choose a surface', value)}
          ${choices.map(surface => option(JSON.stringify(surface), surface, value)).join('')}
          ${option('custom', 'Add a custom surface', value)}
        </select>
        ${useCustom ? `<div class="custom-ward"><label for="atp-custom-surface">Custom surface</label>
          <input id="atp-custom-surface" name="surface" value="${html(draft.surface)}" maxlength="80" required></div>` : ''}
      </div>`
    }

    function logView() {
      const known = locationSuggestions(draft)
      return heading(original ? 'Edit ATP reading' : 'Record ATP', 'Log one surface test in relative light units (RLU).')
        + `<div class="mark-layout">
          <form id="atp-form" class="card placement atp-form">
            <div class="card-heading placement-location-heading"><h2>Test location</h2>
              <button type="button" class="button secondary" id="add-facility" data-action="add-facility"
                aria-haspopup="dialog"${blocked() ? ' disabled' : ''}>Add facility</button></div>
            <div class="placement-fields">
              ${facilityPicker(known.facility)}
              <div class="field" id="atp-ward-field">${wardField(known.area, draft.area, addingWard, 'atp')}</div>
              ${textField('room', 'Room or zone (optional)', known.room)}
              ${surfacePicker()}
              <div class="field"><label for="atp-type">Cleaning type</label>
                <select id="atp-type" name="type">${options(cleaningTypes, draft.type)}</select></div>
              <div class="field"><label for="atp-testedOn">Test date</label>
                <input id="atp-testedOn" type="date" name="testedOn" value="${html(draft.testedOn)}" max="${today()}" required></div>
            </div>
            <div class="atp-managers">${workspace().locations.length ? `
              <button type="button" class="subtle-action choice-manager" id="manage-locations" data-action="manage-locations" aria-haspopup="dialog">Manage saved locations</button>` : ''}${workspace().surfaces.length ? `
              <button type="button" class="subtle-action choice-manager" id="manage-surfaces" data-action="manage-surfaces" aria-haspopup="dialog">Manage custom surfaces</button>` : ''}</div>
            <section class="atp-section" aria-labelledby="atp-readings-heading">
              <div class="card-heading"><div><h2 id="atp-readings-heading">Meter readings</h2>
                <p>Record the post-cleaning reading. Add a baseline if your protocol calls for paired testing.</p></div></div>
              <div class="placement-fields">
                ${numberField('after', 'Post-cleaning RLU', true)}
                ${numberField('before', 'Pre-cleaning RLU (optional)')}
                ${numberField('limit', 'Maximum passing RLU (optional)', false, 'Use the highest reading your facility protocol accepts for this test. Leave blank to record a reading without a cutoff.')}
                ${textField('protocol', 'Meter or protocol (optional)')}
              </div>
            </section>
            <div class="placement-footer">
              <span id="atp-feedback" role="status">${draftStatus()}</span>
              <div>
                ${original ? '<button type="button" class="button secondary" data-atp-action="cancel">Cancel edit</button>' : ''}
                <button type="submit" class="button primary" id="atp-save"${blocked() ? ' disabled' : ''}>${original ? 'Save changes' : 'Save reading'}</button>
              </div>
            </div>
          </form>
          <aside class="card recent" aria-labelledby="recent-atp-heading">
            <div class="card-heading"><h2 id="recent-atp-heading">Recent ATP readings</h2></div>
            ${rows().length ? `<ul>${rows().slice(-5).reverse().map(row => `<li class="atp-reading">
              <div><strong>${html(row.surface)} · ${row.after} RLU</strong>
              <span>${html(locationText(row))} · ${row.testedOn}</span></div>
              <button type="button" class="subtle-action" data-atp-action="edit" data-atp-id="${html(row.id)}" aria-label="Edit ATP reading for ${html(row.surface)}">Edit</button></li>`).join('')}</ul>`
                : '<p class="quiet">Saved readings appear here.</p>'}
            <a class="next-link" href="#atp-reports">View ATP reports</a>
          </aside>
        </div>`
    }

    function draftStatus() {
      const { after, limit } = draft
      if (!/^\d+$/.test(after) || !isRlu(Number(after))) return ''
      if (!limit) return 'This reading will be saved without a cutoff.'
      if (!/^\d+$/.test(limit) || !isRlu(Number(limit))) return ''
      return readingStatus({ after: Number(after), limit: Number(limit) })
    }

    function reportData() {
      const badRange = filters.from && filters.to && filters.from > filters.to
      const matches = badRange ? [] : rows().filter(row =>
        (!filters.facility || key(row.facility) === filters.facility)
        && (!filters.area || key(row.facility, row.area) === filters.area)
        && (!filters.from || row.testedOn >= filters.from) && (!filters.to || row.testedOn <= filters.to))
      const grouped = new Map()
      for (const row of matches) {
        const value = row[filters.group]
        const id = filters.group === 'area' ? key(row.facility, row.area) : key(value)
        const label = filters.group === 'area' && !filters.facility ? `${row.area} · ${row.facility}` : value
        if (!grouped.has(id)) grouped.set(id, { name: label, readings: [] })
        grouped.get(id).readings.push(row)
      }
      const summary = [...grouped.values()]
        .map(({ name, readings }) => ({ name, ...totals(readings) })).sort((a, b) => a.name.localeCompare(b.name))
      return { badRange, matches, summary, total: totals(matches) }
    }

    function reportSelect(name, label, choices) {
      return `<div class="field"><label for="atp-filter-${name}">${label}</label>
        <select id="atp-filter-${name}" data-atp-filter="${name}">
        ${choices.map(([value, text]) => option(value, text, filters[name])).join('')}</select></div>`
    }

    function reportView() {
      const facilities = distinct(rows().map(row => row.facility)).sort((a, b) => a.localeCompare(b))
      if (filters.facility && !facilities.some(name => key(name) === filters.facility)) filters.facility = ''
      const areas = new Map()
      for (const row of rows()) {
        if (!filters.facility || key(row.facility) === filters.facility) {
          areas.set(key(row.facility, row.area), filters.facility ? row.area : `${row.area} · ${row.facility}`)
        }
      }
      if (filters.area && !areas.has(filters.area)) filters.area = ''
      const { badRange, matches, summary, total } = reportData()
      const disabled = summary.length ? '' : ' disabled'
      return heading('ATP reports', 'Review readings and how often they met the cutoff entered for each test.',
        `<div class="report-actions">
          <button type="button" class="button secondary" id="atp-email" data-atp-action="email"${disabled}>Email results</button>
          <button type="button" class="button primary" id="atp-export" data-atp-action="export"${disabled}>Export Excel</button>
        </div>`)
        + `<section class="card report-filters atp-report-filters" aria-label="ATP report filters">
          ${reportSelect('group', 'Group by', Object.entries(groupLabels))}
          ${reportSelect('facility', 'Facility', [['', 'All facilities'], ...facilities.map(name => [key(name), name])])}
          ${reportSelect('area', 'Ward or area', [['', 'All wards and areas'], ...[...areas].sort((a, b) => a[1].localeCompare(b[1]))])}
          <div class="field"><label for="atp-filter-from">Start date</label>
            <input id="atp-filter-from" type="date" data-atp-filter="from" value="${html(filters.from)}"></div>
          <div class="field"><label for="atp-filter-to">End date</label>
            <input id="atp-filter-to" type="date" data-atp-filter="to" value="${html(filters.to)}"></div>
          <div class="report-date-help"><p>Filters use the recorded test date. Start and end dates are included.</p>
            <button type="button" class="subtle-action" data-atp-action="clear-filters"${filters.facility || filters.area || filters.from || filters.to ? '' : ' hidden'}>Clear filters</button>
          </div>
        </section>
        ${badRange ? '<p class="alert" role="alert">Choose an end date on or after the start date.</p>' : ''}
        ${summary.length ? `<section class="report-metrics" aria-label="ATP results summary">
          <div class="card stat"><span>Tests</span><strong>${total.tests}</strong><p>${total.unscored} without a cutoff</p></div>
          <div class="card stat removal-stat"><span>Within cutoff</span><strong>${rateText(total.rate)}</strong><p>${total.within} of ${total.within + total.above} scored</p></div>
          <div class="card stat"><span>Above cutoff</span><strong>${total.above}</strong><p>Tests that exceeded their limit</p></div>
        </section>` : ''}
        <section class="card report-results" aria-labelledby="atp-results-heading">
          <div class="report-heading"><h2 id="atp-results-heading">Results by ${groupLabels[filters.group].toLowerCase()}</h2><p>${definition}</p></div>
          ${summary.length ? `<div class="table-scroll" role="region" aria-label="ATP results" tabindex="0"><table id="atp-summary">
            <thead><tr><th scope="col">${groupLabels[filters.group]}</th>${columns.map(column => `<th scope="col">${column}</th>`).join('')}</tr></thead>
            <tbody>${summary.map(row => `<tr><th scope="row">${html(row.name)}</th>
              ${values(row).map((value, index) => `<td data-label="${columns[index]}">${value}</td>`).join('')}<td class="rate-cell" data-label="Within cutoff">${rateText(row.rate)}</td></tr>`).join('')}</tbody>
          </table></div>` : '<div class="report-empty">No ATP readings match these filters.</div>'}
          <p class="report-foot">ATP indicates residual organic material. Interpret readings with your meter, surface, and facility protocol.
            <a href="${guidance}">CDC cleaning monitoring guidance</a></p>
        </section>
        ${matches.length ? readingsTable(matches) : ''}
        <div class="reset-action"><button type="button" class="button secondary" id="atp-reset" data-atp-action="reset"
          ${!rows().length || blocked() ? ' disabled' : ''}>Reset ATP readings</button></div>`
    }

    const readingColumns = ['Surface', 'Test date', 'Facility', 'Ward or area', 'Room or zone', 'Cleaning type', 'Meter or protocol', 'Pre-cleaning RLU', 'Post-cleaning RLU', 'Maximum passing RLU', 'Result']
    const readingValues = row => [row.surface, row.testedOn, row.facility, row.area, row.room, row.type,
      row.protocol, row.before, row.after, row.limit, readingStatus(row)]

    function readingsTable(items) {
      return `<details id="atp-readings-table" class="card report-results atp-readings"${showReadings ? ' open' : ''}>
        <summary class="report-heading">Individual readings (${items.length})</summary>
        <button type="button" class="button secondary" data-atp-action="export-readings">Export readings</button>
        <div class="table-scroll" role="region" aria-label="Individual ATP readings" tabindex="0"><table>
          <thead><tr>${readingColumns.map(column => `<th scope="col">${column}</th>`).join('')}<th scope="col">Edit</th></tr></thead>
          <tbody>${items.slice().reverse().map(row => `<tr><th scope="row">${html(row.surface)}</th>
            ${readingValues(row).slice(1).map((value, index) => `<td data-label="${readingColumns[index + 1]}">${html(present(value))}</td>`).join('')}
            <td><button type="button" class="subtle-action" data-atp-action="edit" data-atp-id="${html(row.id)}"
              aria-label="Edit ATP reading for ${html(row.surface)}">Edit</button></td></tr>`).join('')}</tbody>
        </table></div></details>`
    }

    function reportDetails() {
      return [
        `Facility · ${main.querySelector('#atp-filter-facility').selectedOptions[0].text}`,
        `Ward or area · ${main.querySelector('#atp-filter-area').selectedOptions[0].text}`,
        `Test dates · ${filters.from || filters.to ? `${filters.from || 'Any start'} to ${filters.to || 'Any end'}` : 'All dates'}`,
        definition,
      ]
    }

    async function exportReport(button, individual) {
      const { matches, summary } = reportData()
      if (!matches.length) return
      button.disabled = true
      try {
        const notes = [`ATP ${individual ? 'readings' : 'report'}${isExample() ? ' · Example data' : ''}`, ...reportDetails()]
        const blob = await RoundsWorkbook.table(individual ? {
          notes, headers: readingColumns, rows: matches.map(readingValues), widths: [27, 14, 24, 22, 19, 17, 22, 21, 22, 24, 18],
        } : {
          notes, headers: [groupLabels[filters.group], ...columns],
          rows: summary.map(row => [row.name, ...values(row), row.rate]),
          widths: [34, 12, 17, 16, 15, 21], percentColumn: 5,
        })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `atp-${individual ? 'readings' : 'report'}-${isExample() ? 'example-' : ''}${today()}.xlsx`
        document.body.append(link)
        link.click()
        link.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        notify('Excel report downloaded.')
      } catch {
        notify('Could not create the Excel report. Try again.')
      } finally {
        button.disabled = false
      }
    }

    function updateTestLocation(field, value) {
      if (draft[field] === value) return
      if (field === 'facility') {
        selectFacility(value)
        const { area } = locationSuggestions(draft)
        main.querySelector('#atp-ward-field').innerHTML = wardField(area, draft.area, addingWard, 'atp')
      } else {
        draft.area = value
        draft.room = ''
      }
      main.querySelector('#atp-room').value = draft.room
      main.querySelector('#atp-choice-room').innerHTML = options(locationSuggestions(draft).room)
    }

    function edit(id) {
      original = rows().find(row => row.id === id) ?? null
      if (!original) return
      draft = Object.fromEntries([...fields, ...numeric].map(field => [field, String(original[field] ?? '')]))
      addingWard = false
      addingSurface = false
      if (location.hash === '#atp') {
        render()
        main.querySelector('#atp-after').focus()
      } else location.hash = 'atp'
    }

    function resetReadings(trigger) {
      if (!rows().length) return
      const snapshot = JSON.stringify(rows())
      AuditReset.open({
        message: `Clear all ${rows().length} ATP readings from ${isExample() ? 'the example workspace' : 'this browser'}?`,
        keep: 'Fluorescent marker placements and shared location and surface choices are kept.',
        trigger,
        reset: async () => {
          const cleared = await change(current => {
            if (JSON.stringify(current.atpEntries) !== snapshot) return false
            current.atpEntries = []
            return true
          })
          if (cleared === null) return
          if (cleared) resetSelections()
          render()
          notify(cleared ? 'ATP readings cleared.' : 'ATP readings changed in another tab. Review the latest report and try again.')
        },
      })
    }

    async function save(form) {
      if (saving || blocked()) return
      const data = new FormData(form)
      const values = Object.fromEntries(fields.map(field => [field, String(data.get(field) ?? draft[field]).trim()]))
      const measurements = Object.fromEntries(numeric.map(field => {
        const value = String(data.get(field) ?? '').trim()
        return [field, value === '' ? null : /^\d+$/.test(value) ? Number(value) : NaN]
      }))
      const editing = original
      const record = { id: editing?.id ?? makeId(), ...values, ...measurements }
      if (!validReading(record, validDay) || !cleaningTypes.includes(record.type) || record.testedOn > today()) {
        notify('Check the location, test date, and readings. Enter each RLU as a whole number of zero or greater.')
        return
      }
      const button = form.querySelector('#atp-save')
      button.disabled = true
      saving = true
      try {
        const saved = await change(current => {
          const items = current.atpEntries
          const index = editing ? items.findIndex(row => row.id === editing.id) : -1
          if (editing && (index < 0 || JSON.stringify(items[index]) !== JSON.stringify(editing))) return false
          const sameFacility = current.locations.filter(place => key(place.facility) === key(record.facility))
          record.facility = sameFacility[0]?.facility ?? record.facility
          record.area = sameFacility.find(place => key(place.area) === key(record.area))?.area ?? record.area
          record.surface = [...presets, ...current.surfaces].find(name => key(name) === key(record.surface)) ?? record.surface
          if (editing) items[index] = record
          else items.push(record)
          current.locations = savedLocations([...current.locations, record])
          current.surfaces = customSurfaces([...current.surfaces, record.surface])
          return true
        })
        if (saved === null) return
        if (saved) {
          original = null
          draft = { ...Object.fromEntries(fields.map(field => [field, record[field]])), surface: '', ...emptyNumbers() }
          addingWard = false
          addingSurface = false
        }
        render()
        notify(saved ? 'ATP reading saved.' : 'This reading changed in another tab. Reopen it from the latest list.')
      } finally {
        saving = false
        button.disabled = blocked()
      }
    }

    main.addEventListener('submit', event => {
      if (event.target.id !== 'atp-form') return
      event.preventDefault()
      void save(event.target)
    })
    main.addEventListener('input', event => {
      const field = event.target
      if (field.form?.id !== 'atp-form' || !Object.hasOwn(draft, field.name)) return
      if (draft[field.name] === field.value) return
      if (field.name === 'facility' || field.name === 'area') updateTestLocation(field.name, field.value)
      else draft[field.name] = field.value
      main.querySelector('#atp-feedback').textContent = draftStatus()
    })
    main.addEventListener('change', event => {
      const field = event.target
      const { atpFilter } = field.dataset
      if (field.id === 'atp-facility') {
        updateTestLocation('facility', field.value)
        return
      }
      if (Object.hasOwn(field.dataset, 'atpWardPicker')) {
        addingWard = field.value === 'custom'
        updateTestLocation('area', field.value && !addingWard ? JSON.parse(field.value) : '')
        main.querySelector('#atp-ward-field').innerHTML = wardField(locationSuggestions(draft).area, draft.area, addingWard, 'atp')
        main.querySelector(addingWard ? '#atp-custom-area' : '#atp-area').focus({ preventScroll: true })
        return
      }
      if (Object.hasOwn(field.dataset, 'atpSurfacePicker')) {
        addingSurface = field.value === 'custom'
        draft.surface = field.value && !addingSurface ? JSON.parse(field.value) : ''
        main.querySelector('#atp-surface-field').outerHTML = surfacePicker()
        main.querySelector(addingSurface ? '#atp-custom-surface' : '#atp-surface').focus({ preventScroll: true })
        return
      }
      if (!Object.hasOwn(filters, atpFilter)) return
      filters[atpFilter] = event.target.value
      if (atpFilter === 'facility') filters.area = ''
      render()
    })
    main.addEventListener('toggle', event => {
      if (event.target.id === 'atp-readings-table' && event.target.isConnected) showReadings = event.target.open
    }, true)
    main.addEventListener('click', event => {
      const button = event.target.closest('button[data-atp-action]')
      if (!button || button.disabled || saving) return
      switch (button.dataset.atpAction) {
        case 'clear-filters':
          filters = { ...newFilters(), group: filters.group }
          render()
          main.querySelector('#atp-filter-facility').focus({ preventScroll: true })
          break
        case 'edit': edit(button.dataset.atpId); break
        case 'cancel':
          original = null
          draft = freshDraft()
          addingWard = false
          addingSurface = false
          render()
          main.querySelector('#atp-after').focus()
          break
        case 'email':
          ReportEmail.open({
            subject: `${isExample() ? 'Example data · ' : ''}ATP cleaning audit results`,
            details: reportDetails(), table: main.querySelector('#atp-summary'), trigger: button,
          })
          break
        case 'export': void exportReport(button, false); break
        case 'export-readings': void exportReport(button, true); break
        case 'reset': resetReadings(button); break
      }
    })
    return { logView, reportView, resetSelections, exampleReadings, selectFacility, clearLocation, clearSurfaceChoice }
  }

  globalThis.CleaningAtp = { connect, validReading }
})()
