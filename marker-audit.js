(() => {
  'use strict'

  const storageKey = `marker-audit.v1:${new URL('.', location.href).pathname}`
  const main = document.querySelector('#main')
  const dialog = document.querySelector('#remove-dialog')
  const surfaceDialog = document.querySelector('#surface-dialog')
  const locationsDialog = document.querySelector('#locations-dialog')
  const facilityDialog = document.querySelector('#facility-dialog')
  const assessmentDialog = document.querySelector('#assessment-dialog')
  const locationChoice = locationsDialog.querySelector('#saved-location-choice')
  const outcomes = {
    full: 'Fully removed',
    partial: 'Partly removed',
    remaining: 'Not removed',
    unable: 'Unable to assess',
  }
  const cleaningTypes = ['Unspecified', 'Routine', 'Terminal', 'Other']
  const presets = [
    'Bed rail', 'Overbed table', 'Call button', 'Door handle', 'Light switch', 'Sink faucet',
    'Toilet flush handle', 'Grab bar', 'Chair armrest', 'Bed controls', 'Bathroom door handle', 'Countertop',
  ]
  const dates = { placed: 'Date placed', assessed: 'Date assessed' }
  const groups = { area: 'Ward or area', facility: 'Facility', surface: 'Surface', type: 'Cleaning type', ...dates }
  const labels = { mark: 'Mark surfaces', check: 'Check results', reports: 'Reports', atp: 'Record ATP', 'atp-reports': 'ATP reports' }
  const icons = {
    mark: '<path d="M4 12h8m-4-4v8m6-9h6m-3-3v6m-3 7h6m-3-3v6"/>',
    check: '<rect x="5" y="4" width="14" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
    report: '<path d="M4 4v16h16M9 15v-4m4 4V7m4 8v-6"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    camera: '<path d="M8 5 6 8H4a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-2l-2-3H8z"/><circle cx="12" cy="13" r="3"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
    pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>',
    full: '<path d="m5 12 4 4L19 6"/>',
    partial: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/>',
    remaining: '<path d="m7 7 10 10M17 7 7 17"/>',
    unable: '<circle cx="12" cy="12" r="8"/><path d="M10 9a2 2 0 1 1 3 2c-1 .5-1 1.2-1 2m0 2.5h.01"/>',
  }
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
  const html = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
  const normalize = value => value.trim().toLowerCase()
  const distinct = values => [...new Map(values.map(value => [normalize(value), value])).values()]
  const standardSurfaces = new Set(presets.map(normalize))
  const customSurfaces = values => distinct(values).filter(surface => !standardSurfaces.has(normalize(surface)))
  const key = (...values) => JSON.stringify(values.map(normalize))
  const locationKey = entry => key(entry.facility, entry.area, entry.room)
  const isPending = entry => entry.outcome === ''
  const makeId = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-')
  const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
  const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
  const dateTimeLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  const calendarLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const dateKey = stamp => {
    const date = new Date(stamp)
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
  }

  const today = () => dateKey(Date.now())
  function validDay(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00Z`)
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  }
  const assessedDay = entry => entry.outcome ? entry.assessedOn ?? dateKey(entry.checkedAt) : ''
  const dayText = day => calendarLabel.format(new Date(`${day}T12:00:00`))
  const emptyWorkspace = () => ({ version: 6, entries: [], atpEntries: [], locations: [], surfaces: [], photoTrash: [] })
  const photoKeys = entry => Object.values(entry.photos ?? {})

  function savedLocations(values, keepRooms = true) {
    const locations = new Map()
    for (const { facility, area, room } of values) {
      const choice = keepRooms && room ? { facility, area, room } : { facility, area }
      const id = key(facility, area, choice.room ?? '')
      locations.delete(id)
      locations.set(id, choice)
    }
    return [...locations.values()]
  }

  function read() {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return emptyWorkspace()
    const data = JSON.parse(raw)
    if (![1, 2, 3, 4, 5, 6].includes(data?.version) || !Array.isArray(data.entries) || data.entries.some(entry =>
      !entry || ['id', 'facility', 'area', 'room', 'surface', 'type', 'placedAt', 'outcome', 'checkedAt']
        .some(field => typeof entry[field] !== 'string')
      || !Number.isFinite(Date.parse(entry.placedAt))
      || (entry.assessedOn !== undefined && !validDay(entry.assessedOn))
      || (entry.photos !== undefined && (!entry.photos || typeof entry.photos !== 'object'
        || Object.entries(entry.photos).some(([phase, id]) => !['before', 'after'].includes(phase) || typeof id !== 'string')))
      || (entry.outcome && (!Object.hasOwn(outcomes, entry.outcome) || !Number.isFinite(Date.parse(entry.checkedAt)))))) {
      throw Error('Unsupported workspace')
    }
    const atpEntries = data.atpEntries ?? []
    if (!Array.isArray(atpEntries) || atpEntries.some(entry => !CleaningAtp.validReading(entry, validDay))) {
      throw Error('Unsupported ATP workspace')
    }
    const workspace = data.version === 1
      ? { ...emptyWorkspace(), version: 1, entries: data.entries, atpEntries }
      : { ...data, atpEntries }
    if (!Array.isArray(workspace.locations) || workspace.locations.some(location =>
      typeof location?.facility !== 'string' || typeof location?.area !== 'string'
      || (location.room !== undefined && typeof location.room !== 'string'))
      || !Array.isArray(workspace.surfaces) || workspace.surfaces.some(surface => typeof surface !== 'string')) {
      throw Error('Unsupported saved choices')
    }
    if (workspace.version >= 5) {
      if (!Array.isArray(workspace.photoTrash) || workspace.photoTrash.some(id => typeof id !== 'string')) {
        throw Error('Unsupported photo storage')
      }
      return { ...workspace, version: 6 }
    }
    return {
      ...workspace,
      version: 6,
      photoTrash: [],
      locations: workspace.version === 4 ? workspace.locations : savedLocations([...workspace.locations, ...workspace.entries]),
      surfaces: workspace.version >= 3 ? workspace.surfaces
        : customSurfaces([...workspace.entries.map(entry => entry.surface), ...workspace.surfaces]),
    }
  }

  let storageError = false
  function openWorkspace() {
    try {
      const workspace = read()
      storageError = false
      return workspace
    } catch {
      storageError = true
      return emptyWorkspace()
    }
  }

  let live = openWorkspace()
  let example = null
  let busy = false
  let toastTimer
  let removeId
  let dateEdit
  let assessmentDate = ''
  let checkedView = false
  let query = ''
  const defaultFilters = () => ({ group: 'area', facility: '', area: '', basis: 'placed', from: '', to: '' })
  let filters = defaultFilters()
  const workspace = () => example ?? live
  const entries = () => workspace().entries
  let placement = placementDefaults()
  let customArea = false
  let selected = new Set()
  let newSurface = ''
  const draftPhotos = new Map()
  const examplePhotos = new Map()

  function placementDefaults() {
    const last = workspace().locations.at(-1)
    const recent = last && entries().findLast(entry => locationKey(entry) === key(last.facility, last.area, last.room ?? ''))
    return { facility: last?.facility ?? '', area: last?.area ?? '', room: last?.room ?? '', type: recent?.type ?? 'Unspecified' }
  }

  function resetSelections() {
    placement = placementDefaults()
    customArea = false
    selected.clear()
    draftPhotos.clear()
    newSurface = ''
    checkedView = false
    assessmentDate = ''
    query = ''
    filters = defaultFilters()
  }

  function notify(message) {
    clearTimeout(toastTimer)
    const toast = document.querySelector('#toast')
    toast.textContent = message
    toastTimer = setTimeout(() => { toast.textContent = '' }, 4500)
  }

  async function change(update) {
    if (busy || (storageError && !example)) return null
    busy = true
    try {
      const writes = new Map()
      if (example) {
        const result = update(example, writes)
        for (const [id, blob] of writes) examplePhotos.set(id, blob)
        for (const id of example.photoTrash) examplePhotos.delete(id)
        example.photoTrash = []
        return result
      }
      const save = async () => {
        const current = read()
        const result = update(current, writes)
        if (result === false) {
          live = current
          return false
        }
        if (writes.size) await MarkerPhotos.storePhotos(writes)
        try {
          localStorage.setItem(storageKey, JSON.stringify(current))
        } catch (error) {
          if (writes.size) await MarkerPhotos.deletePhotos([...writes.keys()]).catch(() => {})
          throw error
        }
        live = current
        if (current.photoTrash.length) {
          try {
            await MarkerPhotos.deletePhotos(current.photoTrash)
            current.photoTrash = []
            localStorage.setItem(storageKey, JSON.stringify(current))
          } catch {
            // The saved queue is retried on the next change.
          }
        }
        return result
      }
      return navigator.locks ? await navigator.locks.request(storageKey, save) : await save()
    } catch {
      notify('Could not save. Check browser storage and try again.')
      return null
    } finally {
      busy = false
    }
  }

  const view = () => Object.hasOwn(labels, location.hash.slice(1)) ? location.hash.slice(1) : 'mark'
  const option = (value, label, current) => `<option value="${html(value)}"${value === current ? ' selected' : ''}>${html(label)}</option>`
  const options = (values, current) => values.map(value => option(value, value, current)).join('')
  const areaName = entry => entry.area + ' · ' + entry.facility
  const atp = CleaningAtp.connect({
    main, workspace, change, render, notify, heading, html, option, options, key, distinct,
    savedLocations, customSurfaces, presets, cleaningTypes, makeId, today, validDay, wardField, locationSuggestions,
    isExample: () => Boolean(example),
    blocked: () => storageError && !example,
  })

  function heading(title, description, action = '') {
    return `<header class="page-heading"><div>
      ${example ? '<span class="example-label">Example data</span>' : ''}
      <h1>${title}</h1><p>${description}</p></div>${action}</header>`
  }

  function textField(name, label, suggestions, placeholder, required = true) {
    return `<div class="field"><label for="place-${name}">${label}</label>
      <input id="place-${name}" name="${name}" maxlength="80" value="${html(placement[name])}" placeholder="${placeholder}"
        list="saved-${name}" autocomplete="off"${required ? ' required' : ''}>
      <datalist id="saved-${name}">${options(suggestions)}</datalist>
    </div>`
  }

  function wardField(areas, value = placement.area, adding = customArea, prefix = 'place') {
    const saved = areas.find(area => normalize(area) === normalize(value))
    const useCustom = adding || Boolean(value && !saved)
    if (!areas.length) {
      return `<label for="${prefix}-area">Ward or area</label>
        <input id="${prefix}-area" name="area" maxlength="80" value="${html(value)}" placeholder="e.g. East wing" required>`
    }
    const selectedArea = useCustom ? 'custom' : saved ? JSON.stringify(saved) : ''
    return `<label for="${prefix}-area">Ward or area</label>
      <select id="${prefix}-area" ${prefix === 'atp' ? 'data-atp-ward-picker' : 'data-ward-picker'} required>
        ${option('', 'Choose a ward or area', selectedArea)}
        ${areas.map(area => option(JSON.stringify(area), area, selectedArea)).join('')}
        ${option('custom', 'Add a ward or area', selectedArea)}
      </select>
      ${useCustom ? `<div class="field custom-ward">
        <label for="${prefix}-custom-area">New ward or area</label>
        <input id="${prefix}-custom-area" name="area" maxlength="80" value="${html(value)}" placeholder="e.g. East wing" required>
      </div>` : ''}`
  }

  function locationSuggestions(context = placement) {
    const known = workspace().locations
    const local = known.filter(location => normalize(location.facility) === normalize(context.facility))
    return {
      facility: distinct(known.map(location => location.facility)),
      area: distinct(local.map(location => location.area).filter(Boolean)),
      room: distinct(local.filter(location => normalize(location.area) === normalize(context.area)).map(location => location.room).filter(Boolean)),
    }
  }

  const surfaceLabels = () => distinct([...workspace().surfaces, ...presets, ...selected])
  const editableSurfaces = () => customSurfaces([...workspace().surfaces, ...selected])

  function surfaceChoices() {
    return surfaceLabels().map((surface, index) => `<button class="surface-button" type="button" id="surface-${index}"
      data-action="surface" data-surface="${html(surface)}" aria-pressed="${selected.has(surface)}">
      <span class="surface-icon">${icon(selected.has(surface) ? 'full' : 'plus')}</span>${html(surface)}
    </button>`).join('')
  }

  function markView() {
    const { facility, area, room } = locationSuggestions()
    const recent = entries().slice(-4).reverse()
    const pending = entries().filter(isPending).length
    return heading('Mark surfaces', 'Record the surfaces you mark before cleaning.')
      + `<div class="mark-layout">
        <form class="card placement" id="placement-form">
          <section aria-labelledby="location-heading">
            <div class="card-heading placement-location-heading">
              <div><span class="section-icon">${icon('pin')}</span><h2 id="location-heading">Placement location</h2></div>
              <button type="button" class="button secondary" id="add-facility" data-action="add-facility" aria-haspopup="dialog"${storageError && !example ? ' disabled' : ''}>
                ${icon('plus')} Add facility</button>
            </div>
            <div class="placement-fields">
              ${textField('facility', 'Facility', facility, 'Facility name')}
              <div class="field" id="placement-ward">${wardField(area)}</div>
              ${textField('room', 'Room or zone (optional)', room, 'e.g. Room 204', false)}
              <div class="field"><label for="place-type">Cleaning type</label>
                <select id="place-type" name="type">${options(cleaningTypes, placement.type)}</select></div>
            </div>
            ${workspace().locations.length ? `<button type="button" class="subtle-action choice-manager" id="manage-locations"
              data-action="manage-locations" aria-haspopup="dialog">Manage saved locations</button>` : ''}
          </section>
          <section class="surface-chooser" aria-labelledby="surfaces-heading">
            <div class="card-heading surface-picker-heading">
              <div><span class="section-icon">${icon('mark')}</span><div>
                <h2 id="surfaces-heading">Surfaces marked</h2><p>Select each spot you marked at this location.</p>
              </div></div>
              <button type="button" class="button secondary photo-action" id="before-photos" data-action="before-photos"
                aria-haspopup="dialog"${!selected.size ? ' disabled' : ''}>${icon('camera')}
                Add before photos<span id="before-photo-count">${draftPhotos.size ? ` (${draftPhotos.size})` : ''}</span></button>
            </div>
            <div class="surface-grid">${surfaceChoices()}</div>
            <div class="custom-surface">
              <div class="field"><label for="new-surface">Custom surface</label>
                <input id="new-surface" maxlength="80" placeholder="e.g. Left bed rail" value="${html(newSurface)}"></div>
              <button type="button" class="button secondary" id="custom-surface" data-action="custom">${icon('plus')} Add</button>
            </div>
            ${editableSurfaces().length ? `<button type="button" class="subtle-action choice-manager" id="manage-surfaces"
              data-action="manage-surfaces" aria-haspopup="dialog">Manage custom surfaces</button>` : ''}
          </section>
          <div class="placement-footer">
            <span aria-live="polite">${selected.size} selected</span>
            <button type="submit" id="save-placement" class="button primary"${!selected.size || (storageError && !example) ? ' disabled' : ''}>
              Save ${selected.size === 1 ? '1 placement' : selected.size ? `${selected.size} placements` : 'placements'}${icon('arrow')}</button>
          </div>
        </form>
        <aside class="card recent" aria-labelledby="recent-heading">
          <div class="card-heading"><span class="section-icon">${icon('check')}</span><h2 id="recent-heading">Recently marked</h2></div>
          ${recent.length ? `<ul>${recent.map(entry => `<li><strong>${html(entry.surface)}</strong>
            <span>${html(entry.room ? `${entry.area} · ${entry.room}` : entry.area)} · ${dateLabel.format(new Date(entry.placedAt))}</span></li>`).join('')}</ul>`
            : '<p class="quiet">Saved placements appear here.</p>'}
          <a class="next-link" href="#check">Check results${pending ? ` <span class="small-count">${pending}</span>` : ''}${icon('arrow')}</a>
        </aside>
      </div>`
  }

  function outcomeCard(entry, readonly) {
    const entryId = html(entry.id)
    const before = entry.photos?.before
    const after = entry.photos?.after
    const photoAction = before && after ? 'View photos' : before ? 'Add after photo' : after ? 'Add before photo' : 'Add photos'
    return `<li class="surface-review">
      <div class="surface-review-title">
        <div><h3>${html(entry.surface)}</h3><p>Placed ${dateTimeLabel.format(new Date(entry.placedAt))}
          ${entry.type === 'Unspecified' ? '' : `· ${html(entry.type)} cleaning`}</p>
          ${isPending(entry) ? '' : `<p>Assessed ${dayText(assessedDay(entry))}</p>`}</div>
        ${isPending(entry) ? '' : `<span class="result-tag ${entry.outcome}">${html(outcomes[entry.outcome])}</span>`}
      </div>
      <div class="outcome-buttons" role="group" aria-label="${html(`Result for ${entry.surface}`)}">
        ${Object.entries(outcomes).map(([id, label]) => `<button type="button" class="outcome ${id}" data-action="result"
          data-id="${entryId}" data-outcome="${id}" aria-pressed="${entry.outcome === id}"${readonly ? ' disabled' : ''}>
          ${icon(id)}${label}</button>`).join('')}
      </div>
      <div class="surface-actions">
        <button type="button" class="button secondary photo-action" id="photos-${entryId}" data-action="placement-photos"
          data-id="${entryId}" aria-haspopup="dialog"${readonly ? ' disabled' : ''}>${icon('camera')} ${photoAction}</button>
        ${isPending(entry) ? '' : `<button type="button" class="subtle-action" id="assessment-${entryId}"
          data-action="edit-assessment-date" data-id="${entryId}" aria-haspopup="dialog"${readonly ? ' disabled' : ''}>Edit assessment date</button>`}
        <button type="button" class="subtle-action" data-action="${isPending(entry) ? 'ask-remove' : 'pending'}"
          data-id="${entryId}"${readonly ? ' disabled' : ''}>${isPending(entry) ? 'Remove placement' : 'Return to pending'}</button>
      </div>
    </li>`
  }

  function queue() {
    const locations = new Map()
    const phrase = normalize(query)
    const matching = entries().filter(entry => isPending(entry) !== checkedView && normalize(
      `${entry.facility} ${entry.area} ${entry.room} ${entry.surface} ${entry.type}`).includes(phrase))
    if (checkedView) matching.sort((a, b) => assessedDay(b).localeCompare(assessedDay(a)) || b.checkedAt.localeCompare(a.checkedAt))
    for (const entry of matching) {
      const id = locationKey(entry)
      if (!locations.has(id)) locations.set(id, [])
      locations.get(id).push(entry)
    }
    if (!locations.size) return `<div class="card blank">
      <span class="section-icon">${icon('check')}</span>
      <h2>${phrase ? 'No matching placements' : checkedView ? 'No results recorded yet' : 'Nothing waiting to be checked'}</h2>
      ${phrase ? '<p>Try a different location or surface.</p>' : checkedView
        ? '<p>Check a pending placement to record a result.</p>'
        : '<a class="button primary" href="#mark">Mark surfaces</a>'}</div>`
    return [...locations.values()].map(items => {
      const { facility, area, room } = items[0]
      return `<section class="card location-group">
        <header class="location-header"><span class="section-icon">${icon('pin')}</span>
          <div><h2>${html(room || area)}</h2><p>${html(room ? `${area} · ${facility}` : facility)}</p></div>
          <span class="small-count">${items.length} ${checkedView ? 'checked' : 'pending'}</span>
        </header>
        <ul>${items.map(entry => outcomeCard(entry, storageError && !example)).join('')}</ul>
      </section>`
    }).join('')
  }

  function checkView() {
    const pending = entries().filter(isPending).length
    return heading('Check results', 'Revisit marked spots after cleaning and record what remains.',
      `<a class="button secondary" href="#mark">${icon('plus')} Mark surfaces</a>`)
      + `<div class="queue-toolbar">
        <div class="segment" role="group" aria-label="Placement status">
          <button type="button" id="show-pending" data-action="show-pending" aria-pressed="${!checkedView}">Pending <span>${pending}</span></button>
          <button type="button" id="show-reviewed" data-action="show-reviewed" aria-pressed="${checkedView}">Reviewed <span>${entries().length - pending}</span></button>
        </div>
        <div class="field queue-search"><label class="sr-only" for="queue-search">Filter by location or surface</label>
          <input type="search" id="queue-search" placeholder="Find a room or surface" value="${html(query)}"></div>
      </div>
      ${pending && !checkedView ? `<div class="card assessment-bar">
        <div><label for="assessment-date">Assessment date</label><p>Applies to results you record below.</p></div>
        <div class="field"><input type="date" id="assessment-date" max="${today()}" value="${html(assessmentDate || today())}"></div>
      </div>` : ''}
      <div id="queue-results">${queue()}</div>`
  }

  function tallies(items) {
    const totals = { placed: items.length, assessed: 0, full: 0, partial: 0, remaining: 0, unable: 0, pending: 0 }
    for (const entry of items) totals[entry.outcome || 'pending']++
    totals.assessed = totals.full + totals.partial + totals.remaining
    return { ...totals, rate: totals.assessed ? totals.full / totals.assessed : null }
  }

  function reportData() {
    const invalid = Boolean(filters.from && filters.to && filters.from > filters.to)
    const matches = invalid ? [] : entries().filter(entry => {
      if (filters.facility && key(entry.facility) !== filters.facility) return false
      if (filters.area && key(entry.facility, entry.area) !== filters.area) return false
      const date = filters.basis === 'assessed' ? assessedDay(entry) : dateKey(entry.placedAt)
      return date && (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to)
    })
    const buckets = new Map()
    for (const entry of matches) {
      const group = filters.group
      const value = group === 'placed' ? dateKey(entry.placedAt) : group === 'assessed' ? assessedDay(entry) || 'Pending' : entry[group]
      const id = group === 'area' ? key(entry.facility, entry.area) : key(value)
      const name = group === 'area' && !filters.facility ? areaName(entry) : value
      if (!buckets.has(id)) buckets.set(id, { name, items: [] })
      buckets.get(id).items.push(entry)
    }
    const rows = [...buckets.values()].map(({ name, items }) => ({ name, ...tallies(items) }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return { invalid, rows, matches, total: tallies(matches) }
  }

  const columns = ['Placed', 'Assessed', 'Fully removed', 'Partly removed', 'Not removed', 'Unable to assess', 'Pending', 'Full removal %']
  const rateDefinition = 'Full removal % = fully removed ÷ assessed. Pending and unable-to-assess placements are counted separately.'
  const rowValues = row => [row.placed, row.assessed, row.full, row.partial, row.remaining, row.unable, row.pending]
  const rateLabel = rate => rate === null ? '—' : percent.format(rate)

  function reportTable(rows) {
    return `<div class="table-scroll" role="region" aria-label="Marker audit report" tabindex="0"><table id="results-table">
      <thead><tr><th scope="col">${groups[filters.group]}</th>${columns.map(name => `<th scope="col">${name}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => `<tr><th scope="row">${html(row.name)}</th>
        ${rowValues(row).map((value, index) => `<td data-label="${columns[index]}">${value}</td>`).join('')}<td class="rate-cell" data-label="Fully removed">${rateLabel(row.rate)}</td></tr>`).join('')}</tbody>
    </table></div>`
  }

  function reportSelect(name, label, choices) {
    return `<div class="field"><label for="filter-${name}">${label}</label><select id="filter-${name}" data-filter="${name}">
      ${choices.map(([value, text]) => option(value, text, filters[name])).join('')}</select></div>`
  }

  function reportView() {
    const facilities = distinct(entries().map(entry => entry.facility)).sort((a, b) => a.localeCompare(b))
    if (filters.facility && !facilities.some(name => key(name) === filters.facility)) filters.facility = ''
    const areas = new Map()
    for (const entry of entries()) {
      if (filters.facility && key(entry.facility) !== filters.facility) continue
      areas.set(key(entry.facility, entry.area), filters.facility ? entry.area : areaName(entry))
    }
    if (filters.area && !areas.has(filters.area)) filters.area = ''
    const { invalid, rows, matches, total } = reportData()
    return heading('Reports', 'Compare marker removal across facilities, wards, and surfaces.',
      `<div class="report-actions">
        <button type="button" class="button secondary" id="email" data-action="email"${!rows.length ? ' disabled' : ''}>${icon('mail')} Email results</button>
        <button type="button" class="button secondary" id="photo-report" data-action="photo-report"${!matches.some(entry => photoKeys(entry).length) ? ' disabled' : ''}>${icon('camera')} Photo report</button>
        <button type="button" class="button primary" id="export" data-action="export"${!rows.length ? ' disabled' : ''}>${icon('download')} Export Excel</button>
      </div>`)
      + `<section class="card report-filters" aria-label="Report filters">
        ${reportSelect('group', 'Group by', Object.entries(groups))}
        ${reportSelect('facility', 'Facility', [['', 'All facilities'], ...facilities.map(name => [key(name), name])])}
        ${reportSelect('area', 'Ward or area', [['', 'All wards and areas'], ...[...areas].sort((a, b) => a[1].localeCompare(b[1]))])}
        ${reportSelect('basis', 'Filter dates by', Object.entries(dates))}
        <div class="field"><label for="filter-from">Start date</label><input id="filter-from" type="date" data-filter="from" value="${html(filters.from)}" aria-describedby="report-date-help"></div>
        <div class="field"><label for="filter-to">End date</label><input id="filter-to" type="date" data-filter="to" value="${html(filters.to)}" aria-describedby="report-date-help"></div>
        <div class="report-date-help"><p id="report-date-help">Start and end dates are included. ${filters.basis === 'assessed'
          ? 'Date assessed shows placements with a recorded result.'
          : 'Date placed shows when each marker was applied.'}</p>
          <button type="button" class="subtle-action" data-action="clear-filters"${filters.facility || filters.area || filters.from || filters.to || filters.basis !== 'placed' ? '' : ' hidden'}>Clear filters</button>
        </div>
      </section>
      ${invalid ? '<p class="alert" role="alert">Choose an end date on or after the start date.</p>' : ''}
      ${rows.length ? `<section class="report-metrics" aria-label="Results summary">
        <div class="card stat"><span>Placements</span><strong>${total.placed}</strong><p>${total.pending} pending</p></div>
        <div class="card stat"><span>Assessed</span><strong>${total.assessed}</strong><p>${total.unable} unable to assess</p></div>
        <div class="card stat removal-stat"><span>Fully removed</span><strong>${rateLabel(total.rate)}</strong><p>${total.full} of ${total.assessed} assessed</p></div>
      </section>` : ''}
      <section class="card report-results" aria-labelledby="results-heading">
        <div class="report-heading"><h2 id="results-heading">Removal by ${groups[filters.group].toLowerCase()}</h2>
          <p>${rateDefinition}</p></div>
        ${rows.length ? reportTable(rows) : '<div class="report-empty">No placements match these filters.</div>'}
        <p class="report-foot">This report measures removal of markers from the spots checked.
          <a href="https://www.cdc.gov/healthcare-associated-infections/hcp/cleaning-global/procedures.html">CDC cleaning monitoring guidance</a></p>
      </section>
      <div class="reset-action">
        <button type="button" class="button secondary" id="reset-audit" data-action="reset-audit"${!entries().length || (storageError && !example) ? ' disabled' : ''}>${icon('trash')} Reset audit data</button>
      </div>`
  }

  function render() {
    const focused = main.contains(document.activeElement) ? document.activeElement.id : ''
    const current = view()
    const method = current.startsWith('atp') ? 'atp' : 'marker'
    document.title = `${labels[current]} · Environmental Cleaning Audit`
    main.innerHTML = (storageError && !example ? '<p class="alert" role="alert">This browser could not read the saved workspace. Live entry is paused.</p>' : '')
      + { mark: markView, check: checkView, reports: reportView, atp: atp.logView, 'atp-reports': atp.reportView }[current]()
    for (const link of document.querySelectorAll('[data-method]')) {
      if (link.dataset.method === method) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    }
    for (const nav of document.querySelectorAll('[data-audit-nav]')) nav.hidden = nav.dataset.auditNav !== method
    for (const link of document.querySelectorAll('[data-view]')) {
      if (link.dataset.view === current) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    const pending = entries().filter(isPending).length
    const count = document.querySelector('#pending-count')
    count.hidden = !pending
    count.textContent = pending
    document.querySelector('#example').textContent = example ? 'Back to live audit' : 'Try example data'
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true })
    if (surfaceDialog.open) renderSurfaceManager()
    if (locationsDialog.open) renderLocationManager()
  }

  function addCustomSurface() {
    const value = newSurface.trim()
    if (!value) {
      document.querySelector('#new-surface').focus()
      return
    }
    const surface = surfaceLabels()
      .find(item => normalize(item) === normalize(value)) ?? value
    selected.add(surface)
    newSurface = ''
    render()
    document.querySelector('#new-surface').focus()
  }

  function renderSurfaceManager() {
    const surfaces = editableSurfaces()
    surfaceDialog.querySelector('#custom-surface-list').innerHTML = surfaces.map(surface => {
      const name = html(surface)
      return `<li><span>${name}</span>
        <button type="button" class="button secondary" data-action="remove-surface" data-surface="${name}"
          aria-label="Remove ${name} from picker">Remove</button></li>`
    }).join('')
    surfaceDialog.querySelector('#custom-surface-empty').hidden = surfaces.length > 0
    surfaceDialog.querySelector('#clear-custom-surfaces').hidden = !surfaces.length
  }

  async function removeSurface(surface) {
    const target = surface ? normalize(surface) : ''
    if (standardSurfaces.has(target)) return
    const keep = target ? label => normalize(label) !== target : label => standardSurfaces.has(normalize(label))
    const saved = await change(current => {
      current.surfaces = current.surfaces.filter(keep)
      return true
    })
    const status = surfaceDialog.querySelector('#custom-surface-status')
    if (!saved) {
      status.textContent = 'Could not remove the surface. Try again.'
      return
    }
    for (const label of selected) if (!keep(label)) selected.delete(label)
    for (const label of draftPhotos.keys()) if (!keep(label)) draftPhotos.delete(label)
    atp.clearSurfaceChoice(keep)
    render()
    status.textContent = surface ? `${surface} removed from the picker.` : 'Custom surfaces cleared.'
    surfaceDialog.querySelector('[data-action="remove-surface"], #surface-done')?.focus()
  }

  function renderLocationManager() {
    const locations = workspace().locations
    const previous = locationChoice.value
    const facilities = distinct(locations.map(item => item.facility))
    locationChoice.innerHTML = option('', 'Choose a saved location', previous)
      + (locations.length ? option('[]', 'All saved locations', previous) : '')
      + facilities.map(facility => {
        const local = locations.filter(item => normalize(item.facility) === normalize(facility))
        const areas = distinct(local.map(item => item.area).filter(Boolean))
        const choices = areas.map(area => option(key(facility, area), area, previous)
          + local.filter(item => item.room && normalize(item.area) === normalize(area))
            .map(item => option(key(facility, area, item.room), `${area} · ${item.room}`, previous)).join('')).join('')
        return `<optgroup label="${html(facility)}">${option(key(facility), `Entire facility · ${facility}`, previous)}${choices}</optgroup>`
      }).join('')
    locationsDialog.querySelector('#remove-location-choice').disabled = !locationChoice.value || (storageError && !example)
  }

  async function addFacility(form) {
    if (busy) return
    const data = new FormData(form)
    const facility = data.get('facility').trim()
    const areas = distinct(data.get('areas').split(/\r?\n/).map(area => area.trim()).filter(Boolean))
    const error = facilityDialog.querySelector('#new-facility-error')
    const fail = message => {
      error.textContent = message
      error.hidden = false
    }
    if (!facility) {
      fail('Enter a facility name.')
      form.elements.facility.focus()
      return
    }
    if (areas.some(area => area.length > 80)) {
      fail('Use up to 80 characters for each ward or area.')
      form.elements.areas.focus()
      return
    }
    const saved = await change(current => {
      if (current.locations.some(location => normalize(location.facility) === normalize(facility))) return false
      const locations = areas.map(area => ({ facility, area }))
      if (areas.length !== 1) locations.push({ facility, area: '' })
      current.locations = savedLocations([...current.locations, ...locations])
      return true
    })
    if (saved === false) {
      fail('This facility is already saved. Choose it in the Facility field.')
      return
    }
    if (!saved) {
      fail('Could not save the facility. Check browser storage and try again.')
      return
    }
    const area = areas.length === 1 ? areas[0] : ''
    if (view() === 'atp') atp.selectFacility(facility, area)
    else {
      draftPhotos.clear()
      placement = { ...placement, facility, area, room: '' }
      customArea = false
    }
    render()
    facilityDialog.close('saved')
    notify('Facility saved.')
  }

  async function removeSavedLocation() {
    if (!locationChoice.value) return
    const path = JSON.parse(locationChoice.value)
    const matchPath = (parts, { facility, area, room }) =>
      parts.every((part, index) => part === normalize([facility, area, room ?? ''][index]))
    const matches = location => matchPath(path, location)
    const removed = await change(current => {
      const selected = current.locations.find(matches)
      const remaining = current.locations.filter(location => !matches(location))
      const parent = path.slice(0, -1)
      if (selected && parent.length && !remaining.some(location => matchPath(parent, location))) {
        remaining.push({ facility: selected.facility, area: parent.length === 2 ? selected.area : '' })
      }
      current.locations = remaining
      return true
    })
    const status = locationsDialog.querySelector('#saved-location-status')
    if (!removed) {
      status.textContent = 'Could not remove the location. Try again.'
      return
    }
    const affected = ['facility', 'area', 'room'].slice(Math.max(0, path.length - 1))
    if (matches(placement)) {
      for (const field of affected) placement[field] = ''
      if (path.length < 3) customArea = false
      draftPhotos.clear()
    }
    atp.clearLocation(matches, affected)
    render()
    status.textContent = path.length ? 'Location removed from suggestions.' : 'Saved location suggestions cleared.'
    locationChoice.focus()
  }

  function readPhotos(keys) {
    return example ? Promise.resolve(new Map(keys.map(id => [id, examplePhotos.get(id)]))) : MarkerPhotos.load(keys)
  }

  function editBeforePhotos(trigger) {
    const slots = [...selected].map((surface, index) => ({ id: String(index), surface, label: `Before cleaning · ${surface}` }))
    if (!slots.length) return
    void MarkerPhotos.edit({
      title: 'Add before photos',
      location: placement,
      description: 'Take one photo per marked surface. Save the placements to keep the photos in this browser.',
      slots,
      read: () => new Map(slots.map(({ id, surface }) => [id, draftPhotos.get(surface)])),
      save: ({ surface }, blob) => {
        if (blob) draftPhotos.set(surface, blob)
        else draftPhotos.delete(surface)
        render()
        return true
      },
      trigger,
    })
  }

  function editPlacementPhotos(id, trigger) {
    const entry = entries().find(item => item.id === id)
    if (!entry) return
    const slots = [{ id: 'before', label: 'Before cleaning' }, { id: 'after', label: 'After cleaning' }]
    void MarkerPhotos.edit({
      title: `Photos · ${entry.surface}`,
      description: [entry.facility, entry.area, entry.room].filter(Boolean).join(' · '),
      slots,
      read: async () => {
        const blobs = await readPhotos(photoKeys(entry))
        return new Map(slots.map(({ id }) => [id, blobs.get(entry.photos?.[id])]))
      },
      save: async ({ id: phase }, blob) => {
        const saved = await change((current, writes) => {
          const item = current.entries.find(row => row.id === id)
          if (!item) return false
          const photos = { ...item.photos }
          if (photos[phase]) current.photoTrash.push(photos[phase])
          if (blob) {
            photos[phase] = makeId()
            writes.set(photos[phase], blob)
          } else delete photos[phase]
          if (Object.keys(photos).length) item.photos = photos
          else delete item.photos
          return true
        })
        if (saved) render()
        return saved
      },
      trigger,
    })
  }

  async function place(form) {
    const data = new FormData(form)
    const context = Object.fromEntries(Object.keys(placement).map(name => [name, (data.get(name) ?? placement[name]).trim()]))
    if (!context.facility || !context.area) {
      notify('Enter the facility and ward or area.')
      document.getElementById(context.facility ? 'place-area' : 'place-facility').focus()
      return
    }
    if (!selected.size || !cleaningTypes.includes(context.type)) return
    const surfaces = [...selected]
    const placedAt = new Date().toISOString()
    const saved = await change((current, writes) => {
      const { entries: items, locations } = current
      const known = locations
      const facility = known.find(item => key(item.facility) === key(context.facility))
      const area = known.find(item => key(item.facility, item.area) === key(context.facility, context.area))
      const room = items.find(item => locationKey(item) === locationKey(context))
      const place = { ...context, facility: facility?.facility ?? context.facility, area: area?.area ?? context.area, room: room?.room ?? context.room }
      const open = new Set(items.filter(item => isPending(item) && locationKey(item) === locationKey(place)).map(item => normalize(item.surface)))
      const unmarked = surfaces.filter(surface => !open.has(normalize(surface)))
      for (const surface of unmarked) {
        const entry = { ...place, id: makeId(), surface, placedAt, outcome: '', checkedAt: '' }
        const before = draftPhotos.get(surface)
        if (before) {
          entry.photos = { before: makeId() }
          writes.set(entry.photos.before, before)
        }
        items.push(entry)
      }
      if (unmarked.length) current.locations = savedLocations([...locations, place])
      current.surfaces = customSurfaces([...current.surfaces, ...unmarked])
      return { count: unmarked.length, place }
    })
    if (!saved) return
    selected.clear()
    draftPhotos.clear()
    placement = saved.place
    customArea = false
    render()
    const skipped = surfaces.length - saved.count
    notify(`${saved.count} ${saved.count === 1 ? 'placement' : 'placements'} saved.${skipped ? ` ${skipped} already pending at this location.` : ''}`)
  }

  async function check(id, outcome) {
    const day = assessmentDate || today()
    let invalidDate = false
    const updated = await change(({ entries: items }) => {
      const index = items.findIndex(entry => entry.id === id)
      if (index < 0) return false
      const entry = items[index]
      if (outcome === '' && items.some(item => item.id !== id && isPending(item)
        && locationKey(item) === locationKey(entry) && normalize(item.surface) === normalize(entry.surface))) return false
      if (outcome && isPending(entry) && (!validDay(day) || day > today() || day < dateKey(entry.placedAt))) {
        invalidDate = true
        return false
      }
      const next = { ...entry, outcome, checkedAt: outcome ? entry.checkedAt || new Date().toISOString() : '' }
      if (outcome) next.assessedOn = assessedDay(entry) || day
      else delete next.assessedOn
      items[index] = next
      return true
    })
    if (updated === null) return
    if (!updated) {
      render()
      if (invalidDate) {
        notify('Choose an assessment date on or after placement, up to today.')
        document.querySelector('#assessment-date')?.focus()
      } else notify('That placement changed. Check the current list and try again.')
      return
    }
    render()
    notify(outcome ? `${outcomes[outcome]} recorded.` : 'Placement returned to pending.')
    if (view() === 'check' && !checkedView) document.querySelector('#queue-results [data-action="result"]')?.focus({ preventScroll: true })
  }

  function editAssessmentDate(id, trigger) {
    const entry = entries().find(item => item.id === id && !isPending(item))
    if (!entry) return
    const current = assessedDay(entry)
    dateEdit = { id, current, triggerId: trigger.id }
    const field = assessmentDialog.querySelector('#edit-assessment-date')
    field.min = dateKey(entry.placedAt)
    field.max = today()
    field.value = current
    assessmentDialog.querySelector('#assessment-detail').textContent = `${entry.surface} · Placed ${dayText(field.min)}`
    assessmentDialog.querySelector('#assessment-error').hidden = true
    assessmentDialog.showModal()
  }

  async function saveAssessmentDate(form) {
    if (!dateEdit || busy) return
    const { id, current } = dateEdit
    const day = new FormData(form).get('date')
    const error = assessmentDialog.querySelector('#assessment-error')
    const saved = await change(({ entries: items }) => {
      const entry = items.find(item => item.id === id && !isPending(item))
      if (!entry || assessedDay(entry) !== current || !validDay(day) || day > today() || day < dateKey(entry.placedAt)) return false
      entry.assessedOn = day
      return true
    })
    if (!saved) {
      error.textContent = saved === false ? 'The date or placement changed. Review the placement and try again.'
        : 'Could not save the assessment date. Try again.'
      error.hidden = false
      return
    }
    assessmentDialog.close()
    render()
    notify('Assessment date saved.')
  }

  function exampleData() {
    const fixture = [
      ['Example Hospital', 'West wing', 'Room 204', 'Routine', ['full', 'partial', 'full', 'remaining', 'full', '']],
      ['Example Hospital', 'East wing', 'Room 118', 'Terminal', ['full', 'full', 'full', 'unable', 'full', '']],
      ['Example Care Center', 'Short stay', 'Room 16', 'Routine', ['partial', 'full', 'remaining', 'full', 'partial', '']],
    ]
    const now = Date.now()
    return fixture.flatMap(([facility, area, room, type, results], index) => {
      const placedAt = new Date(now - (index + 1) * 86400000).toISOString()
      const checkedAt = new Date(now - index * 86400000).toISOString()
      return results.map((outcome, surface) => ({
        id: makeId(), facility, area, room, type, surface: presets[surface], placedAt, outcome, checkedAt: outcome ? checkedAt : '',
      }))
    })
  }

  function resetAudit(trigger) {
    const items = entries()
    if (!items.length) return
    const snapshot = JSON.stringify(items)
    const count = `${items.length} ${items.length === 1 ? 'marker placement' : 'marker placements'}`
    AuditReset.open({
      message: example
        ? `Clear all ${count} and their results from the example workspace?`
        : `Permanently clear all ${count}, their results, and attached photos from this browser, including pending placements at other locations?`,
      keep: 'Reuse your facility, ward, and surface choices for the next audit.',
      trigger,
      reset: async () => {
        const cleared = await change(current => {
          if (snapshot !== JSON.stringify(current.entries)) return false
          current.locations = savedLocations(current.locations, false)
          current.photoTrash.push(...current.entries.flatMap(photoKeys))
          current.entries = []
          return true
        })
        if (cleared === null) return
        if (!cleared) {
          render()
          notify('The audit changed in another tab. Review the latest data and try again.')
          return
        }
        resetSelections()
        location.hash = 'mark'
        render()
        notify(workspace().photoTrash.length ? 'Audit data cleared. Photo cleanup will retry with the next save.'
          : example ? 'Example audit data cleared.' : 'Audit data cleared.')
      },
    })
  }

  function reportLocationLine() {
    return `Facility: ${document.querySelector('#filter-facility').selectedOptions[0].text} | Ward or area: ${document.querySelector('#filter-area').selectedOptions[0].text}`
  }

  function reportDateLine() {
    return `${dates[filters.basis]}: ${filters.from || filters.to ? `${filters.from || 'Any start'} to ${filters.to || 'Any end'}` : 'All dates'}`
  }

  function photoReport(trigger) {
    const { matches, total } = reportData()
    const items = matches.filter(entry => photoKeys(entry).length)
      .sort((a, b) => areaName(a).localeCompare(areaName(b)) || a.placedAt.localeCompare(b.placedAt))
      .map(entry => ({
        photos: entry.photos,
        surface: entry.surface,
        location: areaName(entry),
        placedOn: dateKey(entry.placedAt),
        assessedOn: assessedDay(entry),
        outcome: outcomes[entry.outcome] ?? 'Pending',
      }))
    if (!items.length) return
    void MarkerPhotos.openReport({
      title: 'Fluorescent Marker Audit · Photo report',
      details: [
        ...(example ? ['Example data'] : []),
        reportLocationLine(),
        reportDateLine(),
        `Photos shown for ${items.length} of ${total.placed} placements in this report.`,
        rateDefinition,
      ],
      metrics: [['Placements', total.placed], ['Assessed', total.assessed], ['Full removal', rateLabel(total.rate)],
        ['Pending', total.pending], ['Unable to assess', total.unable]],
      items,
      read: readPhotos,
      filename: `fluorescent-marker-photos-${example ? 'example-' : ''}${dateKey(Date.now())}.html`,
      trigger,
    })
  }

  function emailReport(trigger) {
    ReportEmail.open({
      subject: `${example ? 'Example data · ' : ''}Fluorescent Marker Audit results`,
      details: [
        `Grouped by ${groups[filters.group].toLowerCase()}`,
        reportLocationLine(),
        reportDateLine(),
        rateDefinition,
      ],
      table: document.querySelector('#results-table'),
      trigger,
    })
  }

  async function exportReport(trigger) {
    const { rows } = reportData()
    if (!rows.length) return
    trigger.disabled = true
    try {
      const blob = await RoundsWorkbook.table({
        notes: [
          `Fluorescent Marker Audit${example ? ' | EXAMPLE DATA' : ''}`,
          reportLocationLine(),
          reportDateLine(),
          rateDefinition,
        ],
        headers: [groups[filters.group], ...columns],
        rows: rows.map(row => [row.name, ...rowValues(row), row.rate]),
        widths: [38, 12, 12, 17, 17, 15, 20, 12, 18],
        percentColumn: 8,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `fluorescent-marker-audit-${example ? 'example-' : ''}${dateKey(Date.now())}.xlsx`
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      notify('Excel report downloaded.')
    } catch {
      notify('Could not create the Excel report. Try again.')
    } finally {
      trigger.disabled = false
    }
  }

  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]')
    if (!button || button.disabled || busy) return
    const { action, surface, id, outcome } = button.dataset
    switch (action) {
      case 'clear-filters':
        filters = { ...defaultFilters(), group: filters.group }
        render()
        main.querySelector('#filter-facility').focus({ preventScroll: true })
        break
      case 'example': {
        const records = example ? null : exampleData()
        const readings = records ? atp.exampleReadings() : []
        examplePhotos.clear()
        example = records ? { ...emptyWorkspace(), entries: records, atpEntries: readings, locations: savedLocations([...records, ...readings]) } : null
        resetSelections()
        atp.resetSelections()
        render()
        break
      }
      case 'surface':
        if (selected.has(surface)) {
          selected.delete(surface)
          draftPhotos.delete(surface)
        }
        else selected.add(surface)
        render()
        break
      case 'custom': addCustomSurface(); break
      case 'before-photos': editBeforePhotos(button); break
      case 'placement-photos': editPlacementPhotos(id, button); break
      case 'edit-assessment-date': editAssessmentDate(id, button); break
      case 'cancel-assessment-date': assessmentDialog.close(); break
      case 'photo-report': photoReport(button); break
      case 'manage-surfaces':
        surfaceDialog.querySelector('#custom-surface-status').textContent = ''
        renderSurfaceManager()
        surfaceDialog.showModal()
        break
      case 'remove-surface': await removeSurface(surface); break
      case 'clear-custom-surfaces': await removeSurface(); break
      case 'close-surface-manager': surfaceDialog.close(); break
      case 'manage-locations':
        locationsDialog.querySelector('#saved-location-status').textContent = ''
        locationChoice.value = ''
        renderLocationManager()
        locationsDialog.showModal()
        break
      case 'add-facility':
        facilityDialog.querySelector('form').reset()
        facilityDialog.querySelector('#new-facility-error').hidden = true
        facilityDialog.querySelector('#facility-dialog-help').textContent = view() !== 'atp' && draftPhotos.size
          ? 'Save the current placements first if you want to keep their before photos.'
          : 'Save a facility and its wards for future audits.'
        facilityDialog.returnValue = ''
        facilityDialog.showModal()
        break
      case 'cancel-add-facility': facilityDialog.close(); break
      case 'remove-location-choice': await removeSavedLocation(); break
      case 'close-locations': locationsDialog.close(); break
      case 'show-pending':
      case 'show-reviewed':
        checkedView = action === 'show-reviewed'
        render()
        break
      case 'result':
        if (Object.hasOwn(outcomes, outcome)) await check(id, outcome)
        break
      case 'pending': await check(id, ''); break
      case 'ask-remove': {
        const entry = entries().find(item => item.id === id)
        if (!entry || !isPending(entry)) return
        removeId = id
        dialog.returnValue = ''
        document.querySelector('#remove-detail').textContent = `${entry.surface} · ${entry.room ? `${entry.room} · ` : ''}${areaName(entry)}`
        dialog.showModal()
        break
      }
      case 'email': emailReport(button); break
      case 'reset-audit': resetAudit(button); break
      case 'export': await exportReport(button); break
    }
  })

  function updatePlacement(name, value) {
    if (normalize(placement[name]) !== normalize(value)) {
      const downstream = { facility: ['area', 'room'], area: ['room'] }[name] ?? []
      if (name !== 'type' && placement[name].trim() && draftPhotos.size) {
        draftPhotos.clear()
        const count = document.querySelector('#before-photo-count')
        if (count) count.textContent = ''
        notify('Location changed. Add before photos for the new location.')
      }
      if (name === 'facility') customArea = false
      for (const field of downstream) {
        placement[field] = ''
        document.getElementById(`place-${field}`).value = ''
      }
    }
    placement[name] = value
    const suggestions = locationSuggestions()
    if (name === 'facility') document.querySelector('#placement-ward').innerHTML = wardField(suggestions.area)
    document.querySelector('#saved-room').innerHTML = options(suggestions.room)
  }

  document.addEventListener('input', event => {
    const { id, name, value } = event.target
    if (id === 'queue-search') {
      query = value
      document.querySelector('#queue-results').innerHTML = queue()
    } else if (id === 'new-surface') {
      newSurface = value
    } else if (id.startsWith('place-') && Object.hasOwn(placement, name)) updatePlacement(name, value)
  })

  document.addEventListener('change', event => {
    if (event.target.id === 'assessment-date') {
      const day = event.target.value
      assessmentDate = day === today() ? '' : day
      if (!day) event.target.value = today()
      return
    }
    if (Object.hasOwn(event.target.dataset, 'wardPicker')) {
      const { value } = event.target
      customArea = value === 'custom'
      updatePlacement('area', value && !customArea ? JSON.parse(value) : '')
      document.querySelector('#placement-ward').innerHTML = wardField(locationSuggestions().area)
      document.getElementById(customArea ? 'place-custom-area' : 'place-area').focus({ preventScroll: true })
      return
    }
    if (event.target === locationChoice) {
      locationsDialog.querySelector('#remove-location-choice').disabled = !locationChoice.value || (storageError && !example)
      return
    }
    const { filter } = event.target.dataset
    if (!Object.hasOwn(filters, filter)) return
    filters[filter] = event.target.value
    if (filter === 'facility') filters.area = ''
    render()
  })

  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.target.id === 'new-surface') {
      event.preventDefault()
      addCustomSurface()
    }
  })

  document.addEventListener('submit', async event => {
    if (event.target.id === 'placement-form') {
      event.preventDefault()
      await place(event.target)
    } else if (event.target.id === 'add-facility-form') {
      event.preventDefault()
      await addFacility(event.target)
    } else if (event.target.id === 'assessment-form') {
      event.preventDefault()
      await saveAssessmentDate(event.target)
    }
  })

  dialog.addEventListener('close', async () => {
    if (dialog.returnValue !== 'remove') return
    const id = removeId
    const removed = await change(current => {
      const items = current.entries
      const index = items.findIndex(entry => entry.id === id && isPending(entry))
      if (index < 0) return false
      current.photoTrash.push(...photoKeys(items[index]))
      items.splice(index, 1)
      return true
    })
    if (removed !== null) notify(removed
      ? workspace().photoTrash.length ? 'Placement removed. Photo cleanup will retry with the next save.' : 'Placement removed.'
      : 'That placement changed. Check the current list.')
    render()
  })

  surfaceDialog.addEventListener('close', () => {
    const trigger = document.querySelector('#manage-surfaces') ?? document.querySelector('#new-surface, #atp-surface')
    trigger?.focus({ preventScroll: true })
  })
  locationsDialog.addEventListener('close', () => {
    const trigger = document.querySelector('#manage-locations') ?? document.querySelector('#place-facility, #atp-facility')
    trigger?.focus({ preventScroll: true })
  })
  facilityDialog.addEventListener('close', () => {
    const areaField = view() === 'atp' ? '#atp-area' : '#place-area'
    const target = facilityDialog.returnValue === 'saved' ? areaField : '#add-facility'
    document.querySelector(target)?.focus({ preventScroll: true })
  })
  assessmentDialog.addEventListener('close', () => {
    document.getElementById(dateEdit?.triggerId)?.focus({ preventScroll: true })
    dateEdit = null
  })

  window.addEventListener('focus', () => {
    const field = document.querySelector('#assessment-date')
    if (!field) return
    field.max = today()
    if (!assessmentDate) field.value = today()
  })

  document.querySelector('.skip-link').addEventListener('click', event => {
    event.preventDefault()
    main.focus()
    main.scrollIntoView()
  })
  window.addEventListener('hashchange', () => {
    render()
    if (location.hash !== '#main') {
      main.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  })
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return
    live = openWorkspace()
    if (!example) render()
  })
  for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon)
  render()
})()
