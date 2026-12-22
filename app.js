(() => {
  'use strict'

  const {
    moments, precautions, outcomes, dimensions, metrics, facilityGroups, facilityTypes, localDate, key, round,
    setup, restoreWorkspace, areaKey, areaLabel, roundLocationKey, headcountKey, assessedScopes, report, example, defaults,
  } = RoundsModel
  const storageKey = `rounds-audit.v1:${new URL('.', location.href).pathname}`
  const main = document.querySelector('main')
  const dialog = document.querySelector('dialog')
  const toast = document.querySelector('#toast')
  const pages = { audit: 'Live audit', reports: 'Reports', settings: 'Settings' }
  const observationLists = { roles: 'Staff roles', otherRoles: 'Other role choices', checks: 'Precaution checks' }
  const icons = {
    brand: '<path d="M3 12h5l2.5-6 4.5 12 2-6h4"/><circle cx="20" cy="5" r="1" fill="currentColor" stroke="none"/>',
    activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    chart: '<path d="M4 4v16h16M8 15v-3m5 3V8m5 7V5"/>',
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="15" cy="17" r="2" fill="white"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16m-10 0v10"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    spark: '<path d="M12 3 14 9l6 3-6 2-2 7-2-7-6-2 6-3zM19 3v4m-2-2h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    building: '<path d="M4 21h16M6 21V7l6-3 6 3v14m-8 0v-5h4v5m-2-13v4m-2-2h4"/>',
    clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1" fill="white"/><path d="m9 14 2 2 4-4"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-14a3 3 0 0 1 0 6m5 8v-2a4 4 0 0 0-3-4"/>',
    history: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    droplet: '<path d="M12 3c-3 4-6 7-6 11a6 6 0 1 0 12 0c0-4-3-7-6-11zM9 14a3 3 0 0 0 2 3"/>',
    wash: '<path d="M5 13h14m-12 0v-3a2 2 0 0 1 2-2h5m-3 0V5h5v3m-3 8v2m4-2v2m-8-2v2"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 2.5 8 7 10 4.5-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    cross: '<path d="m6 6 12 12M18 6 6 18"/>',
    minus: '<path d="M5 12h14"/>',
    pencil: '<path d="m15 5 4 4M4 20l4.2-1L20 7.2a2.8 2.8 0 0 0-4-4L4.9 14.7 4 20Z"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M10 9a2 2 0 1 1 3 2c-1 .6-1 1.2-1 2m0 3h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    undo: '<path d="M8 6 4 10l4 4m-4-4h10a5 5 0 0 1 0 10"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
    filter: '<path d="M4 6h16l-6 7v5l-4 2v-7z"/>',
    arrow: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  }
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
  const options = (items, current) => items.map(item => {
    const [value, label] = Array.isArray(item) ? item : [item, item]
    return `<option value="${escape(value)}"${current === value ? ' selected' : ''}>${escape(label)}</option>`
  }).join('')
  const disabled = condition => condition ? ' disabled' : ''

  let storageError = ''
  function load(fallback = setup) {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return fallback()
    return restoreWorkspace(JSON.parse(saved))
  }

  function openLive() {
    try {
      const data = load()
      storageError = ''
      return data
    } catch {
      storageError = 'This browser could not read the audit workspace. Live changes are paused to protect stored data.'
      return setup()
    }
  }

  let live = openLive()
  let demo = null
  const state = () => demo ?? live
  let mode = 'hygiene'
  let selectedRole = ''
  let selectedOtherRole = ''
  const drafts = new Map()
  const recentLimit = 3
  let expandedRound = null
  let toastTimer
  let busy = false
  let pendingDialog
  let dialogTrigger
  const defaultFilters = () => ({ metric: 'hygiene', group: 'area', facility: '', area: '', from: '', to: '' })
  let filters = defaultFilters()

  const page = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'audit'
  const isOtherRole = role => ['other', 'other provider'].includes(role.toLowerCase())
  const otherRoleChoices = settings => settings.otherRoles.filter(label =>
    !isOtherRole(label) && !settings.roles.some(role => sameLabel(role, label)))
  const currentRole = () => isOtherRole(selectedRole) ? selectedOtherRole : selectedRole
  const roleAvailable = (settings, category, role) => settings.roles.includes(category)
    && (role === category || (isOtherRole(category) && otherRoleChoices(settings).includes(role)))
  const defaultDraft = () => ({ hygiene: [], precautions: [], check: '' })
  const draftFor = (role = currentRole()) => {
    if (!drafts.has(role)) drafts.set(role, defaultDraft())
    return drafts.get(role)
  }

  function carryUnassignedDraft() {
    const role = currentRole()
    if (role && !drafts.has(role) && drafts.has('')) {
      drafts.set(role, drafts.get(''))
      drafts.delete('')
    }
  }

  function notify(message, restore) {
    clearTimeout(toastTimer)
    toast.textContent = message
    if (restore) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Restore'
      button.addEventListener('click', restore)
      toast.append(button)
    }
    toastTimer = setTimeout(() => { toast.textContent = '' }, restore ? 10000 : 4200)
  }

  async function changeState(change) {
    if (busy || (storageError && !demo)) return false
    busy = true
    try {
      if (demo) {
        change(demo)
      } else {
        const persist = () => {
          const latest = load(() => structuredClone(live))
          change(latest)
          localStorage.setItem(storageKey, JSON.stringify(latest))
          live = latest
        }
        if (navigator.locks) await navigator.locks.request(storageKey, persist)
        else persist()
      }
      return true
    } catch (error) {
      if (error instanceof WorkspaceChanged) {
        live = openLive()
        render()
        notify('The round changed in another tab. Check the current round and try again.')
      } else {
        notify('Could not save this change. Check browser storage and try again.')
      }
      return false
    } finally {
      busy = false
    }
  }

  class WorkspaceChanged extends Error {}

  function inRound(latest, roundId) {
    if (latest.round.id !== roundId) throw new WorkspaceChanged()
    return latest.round
  }

  const sameLocation = (a, b) => a.facilityId === b.facilityId && a.area === b.area

  function atLocation(latest, session) {
    const active = inRound(latest, session.id)
    if (!sameLocation(active, session)) throw new WorkspaceChanged()
    return active
  }

  function selectField(id, label, entries, value, placeholder, required = false) {
    const choices = placeholder ? [['', placeholder], ...entries] : entries
    return `<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${id}"${required ? ' required' : ''}>${options(choices, value)}</select></div>`
  }

  const facilityOptions = facilities => facilities.map(({ id, name }) => [id, name])
  const facilityById = (settings, id) => settings.facilities.find(facility => facility.id === id)
  const activeFacilities = settings => settings.facilities.filter(facility => !facility.archived)
  const auditFacility = (settings, id) => activeFacilities(settings).find(facility => facility.id === id)
  const settingId = facility => [facility.setting, facility.type].find(id => Object.hasOwn(facilityTypes, id)) ?? 'other'
  const settingLabel = facility => facility.settingName || facilityTypes[settingId(facility)].label

  function pageHead(title, subtitle, action = '') {
    return `<div class="page-head"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`
  }

  function cardTitle(name, title, subtitle = '') {
    return `<div class="card-title"><span class="card-icon">${icon(name)}</span><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div></div>`
  }

  function button(action, label, symbol, config = {}) {
    const { id = action, value = '', className = '', extra = '' } = config
    return `<button type="button" class="button ${className}" id="${id}" data-action="${action}" data-value="${value}"${extra}>${icon(symbol)}${label}</button>`
  }

  function choice(item, active, { number = '', action = 'tag', value = item.id } = {}) {
    return `<button type="button" class="choice" id="choice-${item.id}" data-action="${action}" data-value="${escape(value)}" aria-pressed="${active}">
      ${number ? `<span class="moment-number" aria-hidden="true">${number}</span>` : ''}
      <span>${escape(item.label)}</span><span class="choice-indicator" aria-hidden="true">${active ? icon('check') : ''}</span>
    </button>`
  }

  function rolePicker() {
    const { settings } = state()
    return `<div class="role-picker">
      <h3 id="role-heading">Staff role</h3>
      <div class="role-grid" role="group" aria-labelledby="role-heading">
        ${settings.roles.map((role, index) => `
          <button type="button" class="role-chip" id="role-${index}" data-action="role"
            data-value="${escape(role)}" aria-pressed="${role === selectedRole}">${escape(role)}</button>`).join('')}
      </div>
      ${isOtherRole(selectedRole) ? `<div class="other-role-detail">
        ${selectField('other-role', 'Other staff role',
          [[selectedRole, 'Other or unspecified'], ...otherRoleChoices(settings)], selectedOtherRole, 'Select a role')}
      </div>` : ''}
    </div>`
  }

  function auditLocation(session) {
    const facility = auditFacility(state().settings, session.facilityId)
    const unavailable = storageError && !demo
    const facilityRow = `<div class="audit-location-heading">
      <div class="audit-facility-summary">
        <span>Facility</span><strong id="audit-facility" title="${escape(facility?.name ?? '')}">${escape(facility?.name ?? 'No facility selected')}</strong>
      </div>
      ${button('add-facility', 'Add facility', 'plus', { className: 'location-add', extra: disabled(unavailable) })}
    </div>`
    if (!facility) return `<div class="audit-location">${facilityRow}<p class="help">Add a facility to start auditing.</p></div>`
    const areas = session.area && !facility.areas.includes(session.area)
      ? [...facility.areas, session.area] : facility.areas
    return `<div class="audit-location">${facilityRow}<div class="audit-area-row">
      <div class="field">
        <label for="audit-area">Ward or area</label>
        <select id="audit-area" aria-describedby="audit-facility"${disabled(unavailable)}>
          <option value="" disabled${session.area ? '' : ' selected'}>Choose a ward or area</option>
          ${options(areas, session.area)}
        </select>
      </div>
      ${button('location', 'Location options', 'building', { className: 'location-button', extra: disabled(unavailable) })}
    </div></div>`
  }

  const outcomeChoices = {
    hygiene: [['rub', 'droplet', 'primary'], ['wash', 'wash', ''], ['missed', 'cross', 'missed']],
    precautions: [['met', 'check', 'primary'], ['missed', 'cross', 'missed'], ['unclear', 'help', '']],
  }

  function capture(session) {
    const draft = draftFor()
    const hygiene = mode === 'hygiene'
    const active = draft[mode]
    const role = currentRole()
    const hasFacility = activeFacilities(state().settings).length > 0
    const ready = hasFacility && role && active.length && (hygiene || draft.check) && (!storageError || demo)
    const note = !selectedRole ? 'Choose the staff role you observed.'
      : !role ? 'Choose a role from the Other list.'
        : !active.length ? (hygiene ? 'Choose the moment or moments you observed.' : 'Choose the posted precaution type or types.')
          : !hygiene && !draft.check ? 'Choose the requirement you observed.'
            : session.area ? 'Choosing an outcome logs this opportunity.' : 'Tap an outcome to choose the ward and save.'
    return `
      <section class="card capture" aria-label="Record an observation">
        <div class="capture-head">
          ${cardTitle('clipboard', 'Record an observation')}
        </div>
        <div class="audit-controls">
          ${auditLocation(session)}
          ${rolePicker()}
        </div>
        <div class="segment" role="group" aria-label="Observation type">
          <button type="button" data-action="mode" data-value="hygiene" id="mode-hygiene" aria-pressed="${hygiene}">${icon('droplet')} Hand hygiene</button>
          <button type="button" data-action="mode" data-value="precautions" id="mode-precautions" aria-pressed="${!hygiene}">${icon('shield')} Precautions</button>
        </div>
        <div class="step-title"><h3 id="choice-heading">${hygiene ? 'Which moments applied?' : 'Which precautions were posted?'}</h3><span>Select all that apply</span></div>
        <div class="choice-list${hygiene ? '' : ' type-list'}" role="group" aria-labelledby="choice-heading">
          ${(hygiene ? moments : precautions).map(item => choice(item, active.includes(item.id), { number: hygiene ? item.id : '' })).join('')}
        </div>
        ${hygiene ? '' : `<div class="step-title"><h3 id="check-heading">What did you check?</h3><span>Choose one</span></div>
          <div class="choice-list check-list" role="group" aria-labelledby="check-heading">
            ${state().settings.checks.map((label, index) => choice({ id: `check-${index}`, label }, label === draft.check,
              { action: 'check', value: label })).join('')}
          </div>`}
        <div class="step-title"><h3 id="outcome-heading">What happened?</h3></div>
        <div class="outcomes" role="group" aria-labelledby="outcome-heading" aria-describedby="capture-note">
          ${outcomeChoices[mode].map(([value, symbol, className]) => button('outcome', outcomes[value], symbol,
            { value, className, id: `outcome-${value}`, extra: disabled(!ready) })).join('')}
        </div>
        <p class="capture-note" id="capture-note">${note}</p>
      </section>`
  }

  function activity(entries) {
    const expandable = entries.length > recentLimit
    const expanded = expandable && expandedRound === state().round.id
    const visible = entries.slice(expanded ? 0 : -recentLimit).reverse()
    return `
      <section class="card side-panel activity" aria-label="Recent round activity">
        <div class="panel-header">
          ${cardTitle('history', 'Recent activity', `<span class="round-count"><strong>${entries.length}</strong> logged this round</span>`)}
          ${entries.length ? `<button type="button" class="link-button undo" id="undo" data-action="undo"${disabled(storageError && !demo)}>${icon('undo')} Undo last</button>` : ''}
        </div>
        ${entries.length ? `<ul class="activity-list" id="activity-list">${visible.map((entry, index) => {
          const symbol = entry.outcome === 'missed' ? 'minus' : entry.outcome === 'unclear' ? 'help' : 'check'
          const detail = entry.kind === 'hygiene' ? `Moment ${entry.tags.join(' + ')}`
            : `${entry.tags.map(tag => precautions.find(item => item.id === tag)?.label ?? tag).join(' + ')} · ${entry.check}`
          const facility = facilityById(state().settings, entry.facilityId)
          const location = areaLabel(entry.area, state().settings.facilities.length > 1 ? facility?.name : '')
          const label = escape(`observation ${entries.length - index}, ${entry.role}, ${outcomes[entry.outcome]}, ${detail}, ${location}`)
          return `<li>
            <button type="button" class="edit-entry" id="edit-entry-${escape(entry.id)}" data-action="edit-entry"
              data-value="${escape(entry.id)}" aria-label="Edit ${label}" title="Edit observation"${disabled(storageError && !demo)}>
              <span class="event-dot ${entry.outcome}">${icon(symbol)}</span>
              <span class="entry-text"><strong>${escape(entry.role)} · ${outcomes[entry.outcome]}</strong>
                <small>${escape(detail)} · ${escape(location)}</small></span>
              ${icon('pencil')}
            </button>
            <button type="button" class="remove-entry" id="remove-entry-${escape(entry.id)}" data-action="remove-entry"
              data-value="${escape(entry.id)}" aria-label="Remove ${label}" title="Remove observation"
              ${disabled(storageError && !demo)}>${icon('cross')}</button></li>`
        }).join('')}</ul>` : '<div class="empty">New observations appear here.</div>'}
        ${expandable ? `<button type="button" class="link-button activity-toggle" id="activity-toggle" data-action="toggle-activity"
          aria-expanded="${expanded}" aria-controls="activity-list">
          ${expanded ? `Show latest ${recentLimit}` : `Show all ${entries.length}`}${icon('chevron')}</button>` : ''}
        ${entries.some(entry => entry.outcome !== 'unclear') ? `
          <div class="headcount-shortcut">${button('headcounts', 'Record headcounts', 'people', { extra: disabled(storageError && !demo) })}</div>` : ''}
      </section>`
  }

  function audit() {
    const { round: session, observations } = state()
    const entries = observations.filter(entry => entry.roundId === session.id)
    return `
      ${pageHead('Live audit', 'Record hand hygiene and transmission-based precautions as you observe.',
        button('new-round', 'New round', 'plus', { extra: disabled((storageError && !demo) || !session.area) }))}
      <div class="audit-grid">
        ${capture(session)}
        ${activity(entries)}
      </div>`
  }

  function reportRows() {
    const { observations, settings, headcounts } = state()
    return report(observations, filters, { ...settings, facilities: reportFacilities() }, headcounts)
  }

  function reportAreas() {
    const { observations } = state()
    const facilities = reportFacilities()
    const areas = new Map()
    for (const facility of facilities) {
      if (filters.facility && facility.id !== filters.facility) continue
      const names = new Set(facility.archived ? [] : facility.areas)
      for (const entry of observations) if (entry.facilityId === facility.id) names.add(entry.area)
      for (const name of names) {
        const showFacility = !filters.facility && facilities.length > 1
        areas.set(areaKey(facility.id, name), areaLabel(name, showFacility ? facility.name : ''))
      }
    }
    return [...areas].sort((a, b) => a[1].localeCompare(b[1]))
  }

  function reportFacilities() {
    const { settings, observations } = state()
    const recorded = new Set(observations.map(entry => entry.facilityId))
    return settings.facilities.filter(facility => !facility.archived || recorded.has(facility.id))
  }

  function reports() {
    const facilities = reportFacilities()
    if (filters.facility && !facilities.some(facility => facility.id === filters.facility)) {
      filters.facility = ''
      filters.area = ''
    }
    // Keep historical wards in scope, but clear a selection that no longer exists.
    const areas = reportAreas()
    if (filters.area && !areas.some(([key]) => key === filters.area)) filters.area = ''
    const invalid = filters.from && filters.to && filters.from > filters.to
    const rows = invalid ? [] : reportRows()
    const availableGroups = ['area', 'facility', 'role', ...(filters.metric === 'hygiene' ? ['moment'] : ['precaution', 'check'])]
    const successLabel = filters.metric === 'hygiene' ? 'Performed' : 'Met'
    const rate = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
    return `
      ${pageHead('Reports', 'Compare audit results across facilities, wards, and areas.',
        `<div class="report-actions">
          ${button('email', 'Email results', 'mail', { extra: disabled(!rows.length) })}
          ${button('export', 'Export Excel', 'download', { className: 'primary', extra: disabled(!rows.length) })}
        </div>`)}
      <section class="card filters" aria-label="Report filters">
        <div class="panel-header">
          ${cardTitle('filter', 'Build a table')}
          ${state().observations.some(entry => entry.outcome !== 'unclear')
            ? button('headcounts', 'Record headcounts', 'people', { extra: disabled(storageError && !demo) }) : ''}
        </div>
        <div class="filter-grid">
          ${selectField('metric', 'Measure', Object.entries(metrics), filters.metric)}
          ${selectField('group', 'Group by', availableGroups.map(value => [value, dimensions[value]]), filters.group)}
          ${selectField('facility', 'Facility', facilityOptions(facilities), filters.facility, 'All facilities')}
          ${selectField('area', 'Ward or area', areas, filters.area, 'All wards and areas')}
          <label class="field"><span>From</span><input type="date" id="from" value="${escape(filters.from)}"></label>
          <label class="field"><span>Through</span><input type="date" id="to" value="${escape(filters.to)}"></label>
        </div>
        ${invalid ? '<p class="form-error" role="alert">Choose an end date on or after the start date.</p>' : ''}
      </section>
      <section class="card report-table" aria-labelledby="report-title">
        <div class="section-head"><h2 id="report-title">${metrics[filters.metric]} by ${dimensions[filters.group].toLowerCase()}</h2>
        <p>Use results for quality improvement. Review small groups before sharing to protect staff privacy.</p></div>
        ${rows.length ? `
          <div class="table-scroll" tabindex="0" role="region" aria-label="Audit results">
            <table id="results-table">
              <thead><tr><th scope="col">${dimensions[filters.group]}</th><th scope="col" class="numeric">Verified headcount</th>
              <th scope="col" class="numeric">Assessed opportunities</th><th scope="col" class="numeric">${successLabel}</th>
              <th scope="col" class="numeric">Rate</th></tr></thead>
              <tbody>${rows.map(row => `<tr><th scope="row">${escape(row.name)}</th>
                <td class="numeric">${row.people ?? '—'}</td><td class="numeric">${row.total}</td><td class="numeric">${row.met}</td>
                <td class="numeric rate-cell">${rate.format(row.rate)}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
          <ul class="report-list" role="list" aria-label="Audit results">
            ${rows.map(row => `<li>
              <div class="report-item-heading">
                <h3>${escape(row.name)}</h3>
                <div class="report-item-rate"><span>Rate</span><strong>${rate.format(row.rate)}</strong></div>
              </div>
              <dl class="report-item-counts">
                <div><dt>Assessed</dt><dd>${row.total}</dd></div>
                <div><dt>${successLabel}</dt><dd>${row.met}</dd></div>
                <div><dt>Headcount</dt><dd>${row.people ?? '—'}</dd></div>
              </dl>
            </li>`).join('')}
          </ul>
          <p class="report-legend">Headcounts are optional. A dash means there is no verified count for the group. Reports show the largest verified headcount from one location in a round. A tally applies when the group includes every assessed opportunity it covers. ${['moment', 'precaution'].includes(filters.group)
            ? 'One opportunity can qualify for multiple rows. '
            : ''}Rates use assessed opportunities only.</p>`
          : `<div class="report-empty"><div class="empty"><strong>No results to display</strong>${invalid ? 'Adjust the report date range.' : 'Log an observation or adjust the report filters.'}</div></div>`}
      </section>
      <div class="reset-action">${button('reset-audit', 'Reset audit data', 'trash', {
        extra: disabled((storageError && !demo) || !state().observations.length),
      })}</div>`
  }

  function settingsPage() {
    const { settings } = state()
    const facilities = activeFacilities(settings)
    const saveDisabled = disabled(storageError && !demo)
    return `
      ${pageHead('Settings', 'Set up facilities, staff roles, and precaution checks for this browser.')}
      <div class="settings-grid">
        <section class="card settings-card" aria-label="Facilities and locations">
          <div class="panel-header">
          ${cardTitle('building', 'Facilities and locations', 'Choose a care setting and build the location list for each facility.')}
            ${button('add-facility', 'Add facility', 'plus', { className: 'primary', extra: saveDisabled })}
          </div>
          <ul class="facility-list">
            ${facilities.map(facility => `<li>
              <div><strong>${escape(facility.name)}</strong>
                <small>${escape(settingLabel(facility))} · ${facility.areas.length} ${facility.areas.length === 1 ? 'location' : 'locations'}</small></div>
              <div class="facility-actions">${button('edit-facility', 'Edit', 'settings', {
                id: `edit-facility-${facility.id}`, value: facility.id,
                extra: ` aria-label="Edit ${escape(facility.name)}"${saveDisabled}`,
              })}${button('remove-facility', 'Remove', 'trash', {
                id: `remove-facility-${facility.id}`, value: facility.id,
                extra: ` aria-label="Remove ${escape(facility.name)}"${saveDisabled}`,
              })}</div>
            </li>`).join('') || '<li>Add a facility to start auditing.</li>'}
          </ul>
        </section>
        <form class="card settings-card" id="options-form">
          ${cardTitle('settings', 'Observation lists', 'Enter one group label on each line. Use group names only.')}
          <div class="config-grid">
            ${Object.entries(observationLists).map(([id, label]) => `<div class="field"><label for="${id}">${label}</label>
              <textarea id="${id}" name="${id}" spellcheck="false"${id === 'otherRoles' ? ' aria-describedby="other-roles-help"' : ' required'}${saveDisabled}>${escape(settings[id].join('\n'))}</textarea>
              <button type="button" class="link-button list-default" data-action="list-default" data-value="${id}" aria-label="Use defaults for ${label}"${saveDisabled}>Use defaults</button>
              ${id === 'otherRoles' ? '<small class="help" id="other-roles-help">These roles appear under the Other button.</small>' : ''}
            </div>`).join('')}
          </div>
          <div class="settings-actions"><p class="help">Changes apply to new selections. Existing observations keep their labels.</p>
            <button type="submit" class="button primary"${saveDisabled}>Save lists</button></div>
          <p class="form-error" id="list-error" role="alert" hidden></p>
        </form>
        <section class="card settings-card">
          ${cardTitle('info', 'Audit references')}
          <p class="help">Moments 1–5 follow WHO. Moment 6 is an additional audit item for hand hygiene after glove removal.</p>
          <p class="help">Use your facility’s protocol for posted precautions and what counts as a successful check.</p>
          <div class="references">
            <a href="https://www.who.int/teams/integrated-health-services/infection-prevention-control/hand-hygiene/monitoring-tools" target="_blank" rel="noopener noreferrer">WHO hand hygiene monitoring</a>
            <a href="https://www.cdc.gov/clean-hands/hcp/clinical-safety/" target="_blank" rel="noopener noreferrer">CDC hand hygiene and glove use</a>
            <a href="https://www.cdc.gov/infection-control/hcp/basics/transmission-based-precautions.html" target="_blank" rel="noopener noreferrer">CDC transmission-based precautions</a>
          </div>
        </section>
      </div>`
  }

  function editedLists() {
    return [...main.querySelectorAll('#options-form textarea')]
      .filter(field => field.value !== field.defaultValue || field.validity.customError)
  }

  function restoreListEdit(previous) {
    const field = document.getElementById(previous.id)
    if (field.value === previous.value) return
    const saved = field.defaultValue
    field.value = previous.value
    field.setSelectionRange(previous.selectionStart, previous.selectionEnd, previous.selectionDirection)
    field.scrollTop = previous.scrollTop
    if (saved === previous.defaultValue) return

    // Keep the original baseline until the user resolves a same-list conflict.
    field.defaultValue = previous.defaultValue
    field.setCustomValidity('Choose which version of this list to use.')
    const warning = document.createElement('div')
    warning.className = 'list-conflict'
    warning.innerHTML = `<p role="alert">This list changed in another tab. Your edits are still above.</p>
      <details><summary>View saved list</summary><p>${escape(saved || 'Empty list')}</p></details>
      <button type="button" class="link-button">Use saved list</button>
      <button type="button" class="link-button">Keep my edits</button>`
    const [useSaved, keepEdits] = warning.querySelectorAll('button')
    function resolve(useLatest) {
      field.defaultValue = saved
      if (useLatest) field.value = saved
      field.setCustomValidity('')
      warning.remove()
      field.focus()
    }
    useSaved.addEventListener('click', () => resolve(true))
    keepEdits.addEventListener('click', () => resolve(false))
    field.after(warning)
  }

  function render({ resetLists = false, activityScroll = 0 } = {}) {
    const current = page()
    const edits = current === 'settings' && !resetLists ? editedLists() : []
    if (!state().settings.roles.includes(selectedRole)) selectedRole = ''
    if (!isOtherRole(selectedRole) || !roleAvailable(state().settings, selectedRole, selectedOtherRole)) selectedOtherRole = ''
    const focusedId = main.contains(document.activeElement) ? document.activeElement.id : ''
    document.title = `${pages[current]} · Rounds Audit`
    document.querySelector('#page-label').textContent = pages[current]
    document.querySelector('#today').textContent = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date())
    document.querySelector('#example-badge').hidden = !demo
    document.querySelector('#demo-toggle').innerHTML = demo ? `${icon('arrow')} Back to live data` : `${icon('spark')} Try example data`
    for (const link of document.querySelectorAll('[data-page]')) {
      if (link.dataset.page === current) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    main.innerHTML = (storageError && !demo ? `<p class="notice warning" role="alert">${icon('info')}${storageError}</p>` : '')
      + { audit, reports, settings: settingsPage }[current]()
    edits.forEach(restoreListEdit)
    const list = document.getElementById('activity-list')
    if (list && activityScroll) list.scrollTop = activityScroll
    if (focusedId) document.getElementById(focusedId)?.focus({ preventScroll: true })
  }

  function openDialog(title, description, fields, confirm, submit) {
    if (!dialog.open) dialogTrigger = document.activeElement?.id
    pendingDialog = submit
    dialog.innerHTML = `<form id="dialog-form">
      <h2 id="dialog-title">${title}</h2>${description ? `<p>${description}</p>` : ''}${fields}
      <div class="dialog-actions"><button type="button" class="button" data-action="cancel">Cancel</button>
        <button type="submit" class="button primary">${confirm}</button></div>
    </form>`
    if (!dialog.open) dialog.showModal()
  }

  const cleanLabels = text => [...new Set(text.split(/\r?\n/).map(line => line.trim()).filter(Boolean))]
  const validLabels = labels => labels.length && labels.every(label => label.length <= 80)
  const sameLabel = (a, b) => a.toLowerCase() === b.toLowerCase()

  function settingField(selected) {
    const groups = Object.entries(facilityGroups).map(([id, label]) => {
      const entries = Object.entries(facilityTypes).filter(([, item]) => item.group === id)
        .map(([key, item]) => [key, item.label])
      return `<optgroup label="${label}">${options(entries, selected)}</optgroup>`
    })
    return `<div class="field"><label for="facility-type">Care setting</label>
      <select id="facility-type" name="facility-type" required>
        ${options([['', 'Choose a care setting']], selected)}${groups.join('')}
      </select></div>`
  }

  function refreshLocationSuggestions() {
    const setting = facilityTypes[dialog.querySelector('#facility-type').value]
    const list = dialog.querySelector('#facility-suggestions')
    const custom = dialog.querySelector('#custom-setting')
    const customInput = dialog.querySelector('#facility-setting-name')
    custom.hidden = setting !== facilityTypes.other
    customInput.disabled = custom.hidden
    list.hidden = !setting
    if (!setting) return

    const selected = cleanLabels(dialog.querySelector('#facility-areas').value)
    const focused = list.contains(document.activeElement) ? document.activeElement.id : ''
    const suggestions = setting.areas.map((label, index) => {
      const active = selected.some(area => sameLabel(area, label))
      return button('toggle-suggestion', escape(label), active ? 'check' : 'plus', {
        id: `suggestion-${index}`, value: escape(label), className: 'suggestion-chip',
        extra: ` aria-pressed="${active}"`,
      })
    })
    list.innerHTML = `<div class="suggestion-heading">
      <h3 id="suggestion-heading">Suggested locations</h3>
      <button class="link-button" type="button" id="add-suggestions" data-action="add-suggestions">Add all suggestions</button>
    </div><div class="suggestion-grid" role="group" aria-labelledby="suggestion-heading">${suggestions.join('')}</div>`
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true })
  }

  function updateSuggestedLocations(label) {
    const input = dialog.querySelector('#facility-areas')
    const current = cleanLabels(input.value)
    const suggested = facilityTypes[dialog.querySelector('#facility-type').value].areas
    if (label) {
      const exists = current.some(area => sameLabel(area, label))
      input.value = (exists ? current.filter(area => !sameLabel(area, label)) : [...current, label]).join('\n')
    } else {
      input.value = [...current, ...suggested.filter(area => !current.some(label => sameLabel(label, area)))].join('\n')
    }
    refreshLocationSuggestions()
  }

  function editFacility(facility, useForAudit = false) {
    const selected = facility ? settingId(facility) : ''
    const areas = facility?.areas ?? []
    openDialog(facility ? 'Edit facility' : 'Add facility', 'Name the facility, choose a care setting, and add its audit locations.',
      `<div class="facility-identity">
        <div class="field"><label for="facility-name">Facility name</label>
          <input id="facility-name" name="facility-name" required maxlength="80" placeholder="e.g. Riverside Care Center"
            value="${escape(facility?.name ?? '')}"></div>
        ${settingField(selected)}
      </div>
      <p class="facility-setting-help">Choose Other or custom if the listed care settings don’t fit.</p>
      <div class="field" id="custom-setting" hidden>
          <label for="facility-setting-name">Custom setting name</label>
          <input id="facility-setting-name" name="facility-setting-name" maxlength="80" placeholder="Optional"
            value="${escape(facility?.settingName ?? '')}">
        </div>
        <section class="facility-suggestions" id="facility-suggestions" aria-label="Suggested locations" hidden></section>
        <div class="field"><label for="facility-areas">Wards or areas, one per line</label>
          <textarea id="facility-areas" name="facility-areas" rows="4" required placeholder="e.g. East wing"
            aria-describedby="location-list-help">${escape(areas.join('\n'))}</textarea>
          <small class="help" id="location-list-help">Tap suggestions to add or remove them, or type the facility’s own names.</small>
        </div>
        <p id="facility-error" class="form-error" role="alert" hidden></p>`, useForAudit ? 'Save and use facility' : 'Save facility', async data => {
        const name = data.get('facility-name').trim()
        const setting = data.get('facility-type')
        const type = facilityTypes[setting]
        const customName = (data.get('facility-setting-name') ?? '').trim()
        const locations = cleanLabels(data.get('facility-areas'))
        const error = dialog.querySelector('#facility-error')
        const duplicate = facilities => facilities.some(item =>
          item.id !== facility?.id && (facility || !item.archived) && sameLabel(item.name, name))
        const message = !name ? 'Enter a facility name.'
          : !type ? 'Choose a care setting.'
            : !validLabels(locations) ? 'Enter at least one ward or area. Use up to 80 characters per label.'
              : duplicate(state().settings.facilities) ? 'A facility with that name already exists.' : ''
        if (message) {
          error.textContent = message
          error.hidden = false
          return
        }
        const previous = { ...state().round }
        if (await changeState(latest => {
          const { facilities } = latest.settings
          const archived = !facility && facilities.find(item => item.archived && sameLabel(item.name, name))
          const saved = {
            id: facility?.id ?? archived?.id ?? key(), name, type: type.base ?? setting, setting,
            settingName: setting === 'other' ? customName : '', areas: locations,
          }
          if (duplicate(facilities)) throw new WorkspaceChanged()
          if (facility) {
            const current = facilityById(latest.settings, facility.id)
            if (!current || JSON.stringify(current) !== JSON.stringify(facility)) throw new WorkspaceChanged()
            Object.assign(current, saved)
          } else if (archived) {
            Object.assign(archived, saved)
            delete archived.archived
          } else facilities.push(saved)
          const active = latest.round
          if (useForAudit) {
            active.facilityId = saved.id
            active.area = locations.length === 1 ? locations[0] : ''
          } else if (!active.facilityId) active.facilityId = saved.id
          if (active.facilityId === saved.id && !locations.includes(active.area)) active.area = ''
        })) {
          if (!sameLocation(previous, state().round)) drafts.clear()
          dialog.close()
          render()
          if (useForAudit && locations.length > 1) document.querySelector('#audit-area')?.focus({ preventScroll: true })
          notify('Facility saved.')
        }
      })
    refreshLocationSuggestions()
  }

  function removeFacility(facility) {
    if (!facility || facility.archived) return
    openDialog('Remove facility?', `Remove ${escape(facility.name)} and its saved locations from the audit picker? Recorded audits remain available in Reports.`,
      '', 'Remove facility', async () => {
        const previous = { ...state().round }
        if (await changeState(latest => {
          const current = auditFacility(latest.settings, facility.id)
          if (!current || JSON.stringify(current) !== JSON.stringify(facility)) throw new WorkspaceChanged()
          if (latest.observations.some(entry => entry.facilityId === current.id)) {
            current.archived = true
            current.areas = []
          } else latest.settings.facilities = latest.settings.facilities.filter(item => item.id !== current.id)
          if (latest.round.facilityId === current.id) {
            latest.round.facilityId = activeFacilities(latest.settings)[0]?.id ?? ''
            latest.round.area = ''
          }
        })) {
          if (!sameLocation(previous, state().round)) drafts.clear()
          dialog.close()
          render()
          document.querySelector('#add-facility')?.focus({ preventScroll: true })
          notify('Facility removed from the audit picker.')
        }
      })
  }

  function locationFields(session, currentArea) {
    const facilities = activeFacilities(state().settings)
    const facility = facilities.find(item => item.id === session.facilityId) ?? facilities[0]
    return selectField('location-facility', 'Facility', facilityOptions(facilities), facility.id, '', true)
      + `<p class="location-setting" id="location-setting">${escape(settingLabel(facility))}</p>`
      + selectField('location-area', 'Ward or area', facility.areas, currentArea, 'Select a ward or area', true)
      + `<div class="field" id="new-location-field" hidden>
          <label for="location-new-area">New ward or area</label>
          <input id="location-new-area" name="location-new-area" maxlength="80" required disabled
            aria-describedby="new-location-help">
          <small class="help" id="new-location-help">This location will be added to the selected facility when you save.</small>
        </div>
        <p id="location-error" class="form-error" role="alert" hidden></p>
        <div class="location-actions">
          <button type="button" class="link-button" id="toggle-new-location" data-action="toggle-new-location"
            aria-expanded="false" aria-controls="new-location-field">Add a location</button>
          <button type="button" class="link-button" data-action="manage-facilities">Manage facilities</button>
        </div>`
  }

  function showLocationAddition(add, focus = false) {
    const saved = dialog.querySelector('#location-area')
    const input = dialog.querySelector('#location-new-area')
    const toggle = dialog.querySelector('#toggle-new-location')
    saved.closest('.field').hidden = add
    saved.disabled = add
    dialog.querySelector('#new-location-field').hidden = !add
    input.disabled = !add
    toggle.textContent = add ? 'Choose a saved location' : 'Add a location'
    toggle.setAttribute('aria-expanded', String(add))
    dialog.querySelector('#location-error').hidden = true
    if (focus) (add ? input : saved).focus()
  }

  function pickedLocation(data) {
    const added = data.get('location-new-area')
    const area = (added ?? data.get('location-area') ?? '').trim()
    if (!area || area.length > 80) {
      const error = dialog.querySelector('#location-error')
      error.textContent = 'Enter or select a ward or area. Use up to 80 characters.'
      error.hidden = false
      return null
    }
    return { facilityId: data.get('location-facility'), area, add: added !== null }
  }

  function resolveLocation(latest, request) {
    const facility = auditFacility(latest.settings, request.facilityId)
    if (!facility) throw new WorkspaceChanged()
    const existing = facility.areas.find(area => request.add ? sameLabel(area, request.area) : area === request.area)
    if (!existing && !request.add) throw new WorkspaceChanged()
    if (!existing) facility.areas.push(request.area)
    return { facilityId: facility.id, area: existing ?? request.area }
  }

  async function setAuditLocation(session, request) {
    const before = { ...session }
    const saved = await changeState(latest => {
      Object.assign(atLocation(latest, before), resolveLocation(latest, request))
    })
    if (saved) {
      if (before.area && !sameLocation(before, state().round)) drafts.clear()
      render()
    }
    return saved
  }

  function chooseLocation() {
    const session = { ...state().round }
    openDialog('Choose audit location', 'Select where to log your next observation.',
      locationFields(session, session.area), 'Set location', async data => {
        const request = pickedLocation(data)
        if (request && await setAuditLocation(session, request)) {
          dialog.close()
          notify(`Audit location set to ${state().round.area}.`)
        }
      })
  }

  function editHeadcounts() {
    const { round: session, settings, observations, headcounts } = state()
    const rounds = new Map()
    const locations = new Map()
    for (const item of observations) {
      if (item.outcome === 'unclear') continue
      if (!rounds.has(item.roundId)) rounds.set(item.roundId, rounds.size + 1)
      const id = roundLocationKey(item)
      if (!locations.has(id)) locations.set(id, [])
      locations.get(id).push(item)
    }
    if (!locations.size) return
    const choices = [...locations].map(([id, [entry]]) => {
      const facility = facilityById(settings, entry.facilityId)
      return [id, `Round ${rounds.get(entry.roundId)} · ${entry.date} · ${areaLabel(entry.area, facility?.name)}`]
    }).reverse()
    const preferred = roundLocationKey({ ...session, roundId: session.id })
    let selected = locations.has(preferred) ? preferred : choices[0][0]
    let scopes
    const confirmed = new Map(headcounts.map(item => [headcountKey(item), item.people]))
    const pending = new Map()

    function showLocation() {
      scopes = [...assessedScopes(locations.get(selected)).values()]
        .map((scope, index) => ({ ...scope, field: `headcount-${index}` }))
      const counts = pending.has(selected)
        ? new Map(pending.get(selected).map(item => [headcountKey(item), item.people])) : confirmed
      dialog.querySelector('#headcount-fields').innerHTML = headcountFields(scopes, counts)
      dialog.querySelector('#headcount-error').hidden = true
    }

    function collect(data) {
      const entered = scopes.filter(scope => data.get(scope.field) !== '').map(({ id, field, ...scope }) => ({
        ...scope, people: Number(data.get(field)),
      }))
      const overall = new Map(entered.filter(item => !item.role).map(item => [item.kind, item.people]))
      const invalid = entered.some(item => !Number.isInteger(item.people) || item.people < 1 || item.people > item.total)
      const inconsistent = entered.some(item => item.role && item.people > (overall.get(item.kind) ?? Infinity))
      if (invalid || inconsistent) {
        const error = dialog.querySelector('#headcount-error')
        error.textContent = invalid ? 'Enter a whole number within the assessed count.'
          : 'A role’s headcount must fit within its all-roles headcount.'
        error.hidden = false
        return false
      }
      const changed = scopes.some(scope => data.get(scope.field) !== String(confirmed.get(scope.id) ?? ''))
      if (changed) pending.set(selected, entered.map(({ total, ...item }) => item))
      else pending.delete(selected)
      return true
    }

    // Check every edited location before writing any of them. Other wards can change independently.
    const edited = item => pending.has(roundLocationKey(item))
    const snapshot = workspace => JSON.stringify([
      workspace.observations.filter(item => item.outcome !== 'unclear' && edited(item)).map(item => [item.id, headcountKey(item)]),
      workspace.headcounts.filter(edited),
    ])
    async function save(data) {
      if (!collect(data)) return
      const original = snapshot({ observations, headcounts })
      const saved = await changeState(latest => {
        if (snapshot(latest) !== original) {
          const error = dialog.querySelector('#headcount-error')
          error.textContent = 'An edited location changed in another tab. No headcounts were saved. Review your entries, then cancel and reopen headcounts.'
          error.hidden = false
          throw new WorkspaceChanged()
        }
        latest.headcounts = latest.headcounts.filter(item => !edited(item))
        for (const entries of pending.values()) latest.headcounts.push(...entries)
      })
      if (saved) {
        dialog.close()
        render()
        notify('Headcounts saved.')
      }
    }

    openDialog('Record headcounts', 'Count distinct people for each measure. You can switch locations and save all edits together. Leave unknown counts blank.',
      selectField('headcount-location', 'Round and location', choices, selected)
      + '<div id="headcount-fields"></div><p id="headcount-error" class="form-error" role="alert" hidden></p>',
      'Save headcounts', save)
    showLocation()
    const picker = dialog.querySelector('#headcount-location')
    picker.form.addEventListener('invalid', event => {
      const details = event.target.closest('details')
      if (details) details.open = true
    }, true)
    picker.addEventListener('change', () => {
      if (busy || !picker.form.reportValidity() || !collect(new FormData(picker.form))) {
        picker.value = selected
        return
      }
      selected = picker.value
      showLocation()
    })
  }

  function headcountFields(scopes, confirmed) {
    const field = scope => `<div class="headcount-field">
      <label for="${scope.field}">${escape(scope.role || 'All roles')}<small>${scope.total} assessed</small></label>
      <input id="${scope.field}" name="${scope.field}" type="number" min="1" max="${scope.total}" step="1"
        aria-label="${escape(metrics[scope.kind] + ' · ' + (scope.role || 'All roles'))}"
        value="${confirmed.get(scope.id) ?? ''}">
    </div>`
    return Object.entries(metrics).map(([kind, label]) => {
      const overall = scopes.find(scope => scope.kind === kind && !scope.role)
      if (!overall) return ''
      const roles = scopes.filter(scope => scope.kind === kind && scope.role)
      return `<fieldset class="headcount-measure"><legend>${label}</legend>
        ${field(overall)}
        <details${roles.some(scope => confirmed.has(scope.id)) ? ' open' : ''}>
          <summary>Counts by role</summary>${roles.map(field).join('')}
        </details>
      </fieldset>`
    }).join('')
  }

  function newRound() {
    const session = state().round
    openDialog('Start a new round', 'Choose the location for this round. Saved observations stay in Reports.',
      locationFields(session, session.area), 'Start new round', async data => {
        const request = pickedLocation(data)
        if (!request) return
        if (await changeState(latest => {
          atLocation(latest, session)
          const location = resolveLocation(latest, request)
          latest.round = round(location.facilityId, location.area)
        })) {
          resetCapture()
          dialog.close()
          render()
          document.querySelector('.role-chip')?.focus({ preventScroll: true })
          notify('New round started.')
        }
      })
  }

  async function recordOutcome(outcome) {
    const category = selectedRole
    const role = currentRole()
    const session = state().round
    const draft = draftFor(role)
    const kind = mode
    const tags = [...draft[kind]].sort()
    const check = kind === 'hygiene' ? '' : draft.check
    if (!role || !tags.length || (kind === 'precautions' && !check)) return

    const entry = {
      id: key(), roundId: session.id, role, kind, tags, check, outcome, date: localDate(),
    }

    async function saveAt(request) {
      const saved = await changeState(latest => {
        const active = atLocation(latest, session)
        if (!roleAvailable(latest.settings, category, role)
          || (check && !latest.settings.checks.includes(check))) throw new WorkspaceChanged()
        const location = active.area ? { facilityId: active.facilityId, area: active.area } : resolveLocation(latest, request)
        if (!active.area) Object.assign(active, location)
        latest.observations.push({ ...entry, ...location })
      })
      if (saved) {
        if (kind === 'hygiene') draft.hygiene = []
        render()
        notify(`${role} · ${outcomes[outcome]} logged.`)
      }
      return saved
    }

    if (session.area) {
      await saveAt()
      return
    }
    openDialog('Choose audit location', `Set the ward or area to save this ${escape(role)} observation.`,
      locationFields(session, ''), 'Save observation', async data => {
        const request = pickedLocation(data)
        if (request && await saveAt(request)) dialog.close()
      })
  }

  function editObservation(id) {
    const { round: session, observations, settings } = state()
    const entry = observations.find(item => item.roundId === session.id && item.id === id)
    if (!entry) return
    const scroll = document.getElementById('activity-list').scrollTop
    const roles = config => [...config.roles, ...(config.roles.some(isOtherRole) ? otherRoleChoices(config) : [])]
    // Keep retired choices available on the observation that used them.
    const including = (values, current) => current && !values.includes(current) ? [...values, current] : values
    const facilities = settings.facilities.filter(f => !f.archived || f.id === entry.facilityId)
    const areas = facilityId => {
      const saved = facilityById(settings, facilityId)?.areas ?? []
      return facilityId === entry.facilityId ? including(saved, entry.area) : saved
    }
    const option = (name, value, label, checked, multi = false) => `
      <label><input type="${multi ? 'checkbox' : 'radio'}" name="${name}" value="${escape(value)}"${checked ? ' checked' : ''}>
        <span>${label}</span></label>`
    function fields(kind) {
      const hygiene = kind === 'hygiene'
      const active = entry.kind === kind
      return `<fieldset id="edit-${kind}"${active ? '' : ' hidden disabled'}>
        <h3>Outcome</h3>
        <div class="edit-options edit-three" role="group" aria-label="Outcome">
          ${outcomeChoices[kind].map(([key, symbol]) => option(kind + '-result', key,
            icon(symbol) + escape(outcomes[key]), active && entry.outcome === key)).join('')}
        </div>
        <div class="step-title"><h3>${hygiene ? 'Moments' : 'Posted precautions'}</h3><span>Select all that apply</span></div>
        <div class="edit-options ${hygiene ? 'edit-moments' : 'edit-three'}" role="group" aria-label="${hygiene ? 'Moments' : 'Posted precautions'}">
          ${(hygiene ? moments : precautions).map(item => option('edit-tag', item.id,
            (hygiene ? `<b class="moment-number">${item.id}</b>` : '') + escape(item.label), active && entry.tags.includes(item.id), true)).join('')}
        </div>
        ${hygiene ? '' : `<h3>What did you check?</h3><div class="edit-options" role="group" aria-label="Precaution check">
          ${including(settings.checks, entry.check).map(check => option('edit-check', check, escape(check), entry.check === check)).join('')}
        </div>`}
      </fieldset>`
    }
    function fail(message) {
      const error = dialog.querySelector('#edit-error')
      error.textContent = message
      error.hidden = false
      error.scrollIntoView({ block: 'nearest' })
    }
    async function save(data) {
      const kind = data.get('edit-kind')
      const tags = data.getAll('edit-tag')
      const outcome = data.get(kind + '-result')
      const check = data.get('edit-check') || ''
      if (!outcome) return fail('Choose an outcome.')
      if (!tags.length) return fail(kind === 'hygiene' ? 'Select at least one moment.' : 'Select at least one precaution.')
      if (kind === 'precautions' && !check) return fail('Choose what you checked.')
      const edited = { ...entry, kind, tags, check, outcome, role: data.get('edit-role'),
        facilityId: data.get('edit-facility'), area: data.get('edit-area'), date: data.get('edit-date') }
      const before = assessedScopes([entry])
      const after = assessedScopes([edited])
      let cleared = false
      const saved = await changeState(latest => {
        inRound(latest, session.id)
        const index = latest.observations.findIndex(item => item.id === id && item.roundId === session.id)
        if (JSON.stringify(latest.observations[index]) !== JSON.stringify(entry)
          || (edited.role !== entry.role && !roles(latest.settings).includes(edited.role))
          || (check && check !== entry.check && !latest.settings.checks.includes(check))) throw new WorkspaceChanged()
        if (!sameLocation(edited, entry)) resolveLocation(latest, edited)
        // A tally remains valid when the same observation still belongs to its scope.
        latest.headcounts = latest.headcounts.filter(item => {
          const key = headcountKey(item)
          if (before.has(key) === after.has(key)) return true
          cleared = true
          return false
        })
        latest.observations[index] = edited
      })
      if (!saved) return fail('Changes were not saved. Cancel and reopen the entry to check the latest data.')
      dialog.close()
      render({ activityScroll: scroll })
      notify(cleared ? 'Observation updated. Recheck affected headcounts.' : 'Observation updated.')
    }

    openDialog('Edit observation', '', `<div id="entry-editor">
      <div class="edit-options edit-kind" role="group" aria-label="Observation type">
        ${option('edit-kind', 'hygiene', icon('droplet') + 'Hand hygiene', entry.kind === 'hygiene')}
        ${option('edit-kind', 'precautions', icon('shield') + 'Precautions', entry.kind === 'precautions')}
      </div>
      ${selectField('edit-role', 'Staff role', including(roles(settings), entry.role), entry.role, '', true)}
      ${fields('hygiene')}${fields('precautions')}
      <details>
        <summary>Location and date <small>${escape(areaLabel(entry.area, facilityById(settings, entry.facilityId)?.name))} · ${escape(entry.date)}</small></summary>
        ${selectField('edit-facility', 'Facility', facilityOptions(facilities), entry.facilityId, '', true)}
        ${selectField('edit-area', 'Ward or area', areas(entry.facilityId), entry.area, '', true)}
        <label class="field"><span>Observation date</span><input type="date" name="edit-date" value="${escape(entry.date)}" required></label>
      </details>
      <p id="edit-error" class="form-error" role="alert" hidden></p>
    </div>`, 'Save changes', save)
    const editor = dialog.querySelector('#entry-editor')
    const details = editor.querySelector('details')
    editor.addEventListener('invalid', event => { if (details.contains(event.target)) details.open = true }, true)
    editor.addEventListener('change', ({ target }) => {
      editor.querySelector('#edit-error').hidden = true
      if (target.name === 'edit-kind') {
        for (const fieldset of editor.querySelectorAll('fieldset')) {
          fieldset.hidden = fieldset.disabled = fieldset.id !== 'edit-' + target.value
        }
      }
      if (target.name === 'edit-facility') {
        const selected = target.value === entry.facilityId ? entry.area : ''
        editor.querySelector('#edit-area').innerHTML = options([['', 'Choose a ward or area'], ...areas(target.value)], selected)
      }
      if (details.contains(target)) {
        const values = new FormData(target.form)
        const facility = facilityById(settings, values.get('edit-facility'))
        details.querySelector('small').textContent = [values.get('edit-area'), facility?.name, values.get('edit-date')].filter(Boolean).join(' · ')
      }
    })
  }

  async function removeObservation(id) {
    const { round: session, observations } = state()
    const inSession = item => item.roundId === session.id
    const entry = id === undefined ? observations.findLast(inSession)
      : observations.find(item => inSession(item) && item.id === id)
    if (!entry) return
    const location = roundLocationKey(entry)
    const affected = item => entry.outcome !== 'unclear' && roundLocationKey(item) === location
      && item.kind === entry.kind && (!item.role || item.role === entry.role)
    const roundIds = data => JSON.stringify(data.observations.filter(inSession).map(item => [item.id, headcountKey(item), item.outcome]))
    const scroll = document.getElementById('activity-list')?.scrollTop
    const keyboard = document.activeElement?.matches('.remove-entry:focus-visible')
    let position, removedCounts, remainingIds
    if (await changeState(latest => {
      inRound(latest, session.id)
      position = latest.observations.findIndex(item => inSession(item) && item.id === entry.id)
      if (JSON.stringify(latest.observations[position]) !== JSON.stringify(entry)
        || (id === undefined && latest.observations.findLastIndex(inSession) !== position)) {
        throw new WorkspaceChanged()
      }
      latest.observations.splice(position, 1)
      removedCounts = latest.headcounts.filter(affected)
      if (removedCounts.length) latest.headcounts = latest.headcounts.filter(item => !affected(item))
      if (id !== undefined) remainingIds = roundIds(latest)
    })) {
      const clearedHeadcounts = removedCounts.length > 0
      if (id !== undefined) {
        render({ activityScroll: scroll })
        notify(clearedHeadcounts ? 'Observation and affected headcounts removed.' : 'Observation removed.', async () => {
          if (await changeState(latest => {
            inRound(latest, session.id)
            // Never replace a newer tally or restore into a changed round.
            if (roundIds(latest) !== remainingIds || latest.headcounts.some(affected)) throw new WorkspaceChanged()
            latest.observations.splice(position, 0, entry)
            latest.headcounts.push(...removedCounts)
          })) {
            render({ activityScroll: scroll })
            if (keyboard) document.getElementById(`remove-entry-${id}`)?.focus({ preventScroll: true })
            notify(clearedHeadcounts ? 'Observation and headcounts restored.' : 'Observation restored.')
          }
        })
        if (keyboard) toast.querySelector('button').focus({ preventScroll: true })
        return
      }
      // Only Undo last prepares the capture form for a correction.
      const last = entry
      if (!sameLocation(last, state().round)) {
        render()
        notify(`Observation in ${last.area} undone.${clearedHeadcounts ? ' Its affected headcounts were cleared.' : ''}`)
        return
      }
      const { settings } = state()
      selectedRole = settings.roles.includes(last.role) ? last.role
        : otherRoleChoices(settings).includes(last.role) ? settings.roles.find(isOtherRole) ?? '' : ''
      selectedOtherRole = isOtherRole(selectedRole) ? last.role : ''
      mode = last.kind
      const draft = draftFor()
      draft[mode] = [...last.tags]
      if (mode === 'precautions') draft.check = state().settings.checks.includes(last.check) ? last.check : ''
      render()
      notify(clearedHeadcounts ? 'Observation undone. The affected headcounts were cleared.'
        : 'Last observation undone. Its selections are ready to correct.')
    }
  }

  function resetCapture() {
    expandedRound = null
    selectedRole = ''
    selectedOtherRole = ''
    drafts.clear()
    mode = 'hygiene'
  }

  function toggleDemo() {
    demo = demo ? null : example()
    resetCapture()
    filters = defaultFilters()
    render({ resetLists: true })
    notify(demo ? 'Example workspace opened.' : 'Live workspace opened.')
  }

  function resetAudit(trigger) {
    const { observations, headcounts } = state()
    if (!observations.length) return
    const snapshot = JSON.stringify([observations, headcounts])
    const count = `${observations.length} ${observations.length === 1 ? 'observation' : 'observations'}`
    AuditReset.open({
      message: demo
        ? `Clear all ${count} and headcounts from the example workspace?`
        : `Permanently clear all ${count} and headcounts from this browser, including other rounds and locations?`,
      keep: 'Reuse your facility presets, staff roles, and reporting settings for the next audit.',
      trigger,
      reset: async () => {
        const saved = await changeState(latest => {
          if (snapshot !== JSON.stringify([latest.observations, latest.headcounts])) throw new WorkspaceChanged()
          const { facilityId, area } = latest.round
          const facilities = activeFacilities(latest.settings)
          const facility = facilities.find(item => item.id === facilityId)
          latest.settings.facilities = facilities
          latest.round = round(facility?.id ?? facilities[0]?.id ?? '', facility?.areas.includes(area) ? area : '')
          latest.observations = []
          latest.headcounts = []
        })
        if (!saved) return
        resetCapture()
        filters = defaultFilters()
        location.hash = 'audit'
        render()
        notify(demo ? 'Example audit data cleared.' : 'Audit data cleared.')
      },
    })
  }

  function reportLocations() {
    const facilityLabel = facilityById(state().settings, filters.facility)?.name
    const locationLabel = reportAreas().find(([id]) => id === filters.area)?.[1]
    return { facilityLabel, locationLabel }
  }

  function emailReport(trigger) {
    const { facilityLabel, locationLabel } = reportLocations()
    ReportEmail.open({
      subject: `${demo ? 'Example data · ' : ''}${metrics[filters.metric]} audit results`,
      details: [
        `Grouped by ${dimensions[filters.group].toLowerCase()}`,
        `Facility: ${facilityLabel || 'All facilities'} | Ward or area: ${locationLabel || 'All wards and areas'}`,
        `Observation dates: ${filters.from || 'Any start'} to ${filters.to || 'Any end'}`,
        ...(['moment', 'precaution'].includes(filters.group) ? ['One observation can qualify for multiple rows.'] : []),
      ],
      table: document.querySelector('#results-table'),
      trigger,
    })
  }

  async function exportReport(trigger) {
    const rows = reportRows()
    if (!rows.length) return
    const isExample = Boolean(demo)
    trigger.disabled = true
    try {
      const blob = await RoundsWorkbook.workbook(rows, { ...filters, ...reportLocations() }, isExample)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `rounds-audit-${isExample ? 'example-' : ''}${localDate()}.xlsx`
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      notify('Excel report downloaded.')
    } catch {
      notify('Could not create the Excel report. Try exporting again.')
    } finally {
      trigger.disabled = false
    }
  }

  document.addEventListener('click', async event => {
    const trigger = event.target.closest('button[data-action]')
    if (!trigger || trigger.disabled || busy) return
    const { action, value } = trigger.dataset
    switch (action) {
      case 'demo': toggleDemo(); break
      case 'location': chooseLocation(); break
      case 'new-round': newRound(); break
      case 'headcounts': editHeadcounts(); break
      case 'add-facility': editFacility(undefined, page() === 'audit'); break
      case 'edit-facility': editFacility(facilityById(state().settings, value)); break
      case 'remove-facility': removeFacility(auditFacility(state().settings, value)); break
      case 'list-default': {
        const field = document.getElementById(value)
        if (Object.hasOwn(observationLists, value) && field) {
          field.value = defaults[value].join('\n')
          notify('Defaults loaded. Save lists to apply them.')
        }
        break
      }
      case 'cancel': dialog.close(); break
      case 'manage-facilities':
        dialog.close()
        location.hash = 'settings'
        break
      case 'toggle-suggestion': updateSuggestedLocations(value); break
      case 'add-suggestions': updateSuggestedLocations(); break
      case 'toggle-new-location':
        showLocationAddition(trigger.getAttribute('aria-expanded') !== 'true', true)
        break
      case 'outcome': await recordOutcome(value); break
      case 'undo': await removeObservation(); break
      case 'edit-entry': editObservation(value); break
      case 'remove-entry': await removeObservation(value); break
      case 'toggle-activity':
        expandedRound = expandedRound === state().round.id ? null : state().round.id
        render()
        break
      case 'email': emailReport(trigger); break
      case 'reset-audit': resetAudit(trigger); break
      case 'export': await exportReport(trigger); break
      case 'role':
        if (selectedRole !== value) selectedOtherRole = ''
        selectedRole = value
        carryUnassignedDraft()
        render()
        break
      case 'mode':
        mode = value
        render()
        break
      case 'check':
        if (state().settings.checks.includes(value)) {
          draftFor().check = value
          render()
        }
        break
      case 'tag': {
        const draft = draftFor()
        draft[mode] = draft[mode].includes(value) ? draft[mode].filter(id => id !== value) : [...draft[mode], value]
        render()
        break
      }
    }
  })

  document.addEventListener('input', event => {
    if (event.target.id === 'facility-areas') refreshLocationSuggestions()
  })

  document.addEventListener('change', async event => {
    const { id, value } = event.target
    if (id === 'audit-area') {
      const session = state().round
      if (!value || busy || !await setAuditLocation(session, { facilityId: session.facilityId, area: value, add: false })) render()
    } else if (id === 'other-role') {
      selectedOtherRole = value
      carryUnassignedDraft()
      render()
    } else if (id === 'location-facility') {
      const facility = facilityById(state().settings, value)
      dialog.querySelector('#location-area').innerHTML = options([['', 'Select a ward or area'], ...(facility?.areas ?? [])], '')
      dialog.querySelector('#location-setting').textContent = facility ? settingLabel(facility) : ''
      dialog.querySelector('#location-new-area').value = ''
      showLocationAddition(false)
    } else if (id === 'facility-type') {
      refreshLocationSuggestions()
    } else if (page() === 'reports' && Object.hasOwn(filters, id)) {
      filters[id] = value
      if (id === 'facility') filters.area = ''
      if (id === 'metric' && ['moment', 'precaution', 'check'].includes(filters.group)) filters.group = 'area'
      render()
    }
  })

  document.addEventListener('submit', async event => {
    event.preventDefault()
    const data = new FormData(event.target)
    if (event.target.id === 'dialog-form') {
      if (!busy) await pendingDialog(data)
    } else if (event.target.id === 'options-form') {
      const names = Object.keys(observationLists)
      const lists = Object.fromEntries(names.map(name => [name, cleanLabels(data.get(name))]))
      if (!validLabels(lists.roles) || !validLabels(lists.checks) || (lists.otherRoles.length && !validLabels(lists.otherRoles))) {
        const error = document.querySelector('#list-error')
        error.textContent = 'Enter at least one staff role and precaution check. Use up to 80 characters per label.'
        error.hidden = false
        return
      }
      const edits = editedLists().map(({ id, defaultValue }) => ({ id, defaultValue }))
      if (await changeState(latest => {
        for (const { id, defaultValue } of edits) {
          if (latest.settings[id].join('\n') !== defaultValue) throw new WorkspaceChanged()
        }
        for (const { id } of edits) latest.settings[id] = lists[id]
      })) {
        for (const draft of drafts.values()) if (!state().settings.checks.includes(draft.check)) draft.check = ''
        render({ resetLists: true })
        notify('Observation lists saved.')
      }
    }
  })

  dialog.addEventListener('close', () => {
    pendingDialog = null
    const trigger = document.getElementById(dialogTrigger)
    if (trigger && (document.activeElement === document.body || dialog.contains(document.activeElement))) {
      trigger.focus({ preventScroll: true })
    }
  })
  window.addEventListener('hashchange', () => {
    render()
    if (location.hash !== '#main') window.scrollTo(0, 0)
  })
  window.addEventListener('storage', event => {
    if (event.key !== null && event.key !== storageKey) return
    const previous = live.round
    const previousSettings = live.settings
    const previousError = storageError
    live = openLive()
    if (!demo) {
      if (previous.id !== live.round.id || (previous.area && !sameLocation(previous, live.round))) drafts.clear()
      for (const draft of drafts.values()) if (!live.settings.checks.includes(draft.check)) draft.check = ''
      // A new observation does not require rebuilding the form under the user's cursor.
      if (page() === 'settings' && previousError === storageError
        && JSON.stringify(previousSettings) === JSON.stringify(live.settings)) return
      render()
    }
  })

  for (const span of document.querySelectorAll('[data-icon]')) span.innerHTML = icon(span.dataset.icon)
  render()
})()
