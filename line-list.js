(() => {
  'use strict'
  const { uid, stays, covers, byDate, validate, issues } = LineList
  const $ = selector => document.querySelector(selector)
  const workspace = $('#workspace')
  const sheet = $('#sheet')
  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch])
  const fmt = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' })
  const day = value => value ? fmt.format(new Date(value)) : 'Ongoing'
  const types = { stay:'Location', test:'Test', care:'Care or procedure', event:'Key event' }
  const names = {
    care: ['Wound care','Dialysis','Surgery','Device care','Therapy','Imaging','Transport','Other'],
    event: ['Symptom onset','Exposure','Precautions started','Precautions ended','Notification','Treatment started','Treatment stopped','Other'],
  }
  const paths = {
    stay:'M3 20V5m18 15v-9H3m0 6h18M7 11V8h4v3m3 0V7h5l2 4',
    test:'M7 3h10m-8 0v7L4 19q-1 2 2 2h12q3 0 2-2L15 10V3M7 14h10',
    care:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    event:'M5 21V4m0 0c6-5 9 5 15 0v10c-6 5-9-5-15 0',
    edit:'m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L5 15 4 20z',
    plus:'M5 12h14M12 5v14', close:'M6 6l12 12M18 6 6 18', next:'M5 12h14m-6-6 6 6-6 6',
  }
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
  const btn = (action, text, style = '', id = '') => `<button type="button" data-do="${action}" class="${style}" data-id="${esc(id)}">${text}</button>`
  const unique = arr => [...new Set(arr.filter(Boolean))]
  const location = s => [s.facility, s.unit, s.room].filter(Boolean).join(' · ')
  const stayName = s => location(s) + '  /  ' + s.date + ' to ' + (s.end || 'ongoing')
  const count = (n, name) => n + ' ' + (n === 1 ? name : name === 'entry' ? 'entries' : name + 's')
  const unlinked = i => i.kind !== 'stay' && !i.stayId
  let people = [], activeId, example = false, dirty = false, timer
  const active = () => people.find(p => p.id === activeId)

  function flash(text) {
    clearTimeout(timer)
    $('#message').textContent = text
    timer = setTimeout(() => { $('#message').textContent = '' }, 3400)
  }

  function render() {
    $('#export').hidden = !people.length
    const person = active()
    if (!person) {
      workspace.innerHTML = `<section class="card start">
        <span class="tile event">${icon('event')}</span>
        <h2>Start a case timeline</h2>
        <p>Give each person a code. Add one stay for each room, then link test results, care and decisions to the right stay.</p>
        ${btn('new','Add first case ' + icon('next'),'primary')}
        <div class="links">${btn('open','Open a draft','text')}${btn('example','Try example data','text')}</div>
        </section>`
      return
    }
    const {blocks, review} = issues(person)
    const records = [...person.items].sort(byDate).reverse()
    const locations = stays(person)
    const last = locations.at(-1)
    const list = people.map(p => `<option value="${p.id}"${p === person ? ' selected' : ''}>${esc(p.code)}${issues(p).blocks.length ? ' · Needs review' : ''}</option>`).join('')
    workspace.innerHTML = `${example ? `<div class="example">Example data ${btn('reset','Exit example','text')}</div>` : ''}
      <div class="layout">
        <section class="card entry">
          <div class="row"><label for="person">Case · ${people.length} total</label>${btn('new',icon('plus')+'New case','text')}</div>
          <div class="row"><select id="person">${list}</select>${btn('person','Edit case')}</div>
          <h2>Log an entry</h2>
          <div class="actions">${Object.entries(types).map(([key,title]) => btn('add',`<span class="tile ${key}">${icon(key)}</span>${title}`,'add',key)).join('')}</div>
          ${last ? `<div class="recent"><small>Latest location</small><strong>${esc(location(last))}</strong>
            <span>${day(last.date)} – ${day(last.end)}</span>
            ${btn('transfer','Transfer to another room ' + icon('next'),'text',last.id)}</div>` : ''}
          <div class="save">${btn('save','Save draft','text')}<small>${dirty ? 'Changes in this tab' : example ? 'Practice list' : 'Draft opened or saved'}</small></div>
        </section>
        <section class="card history" aria-label="Case timeline">
          <div class="row"><h2>${esc(person.code)} <span>· Timeline</span></h2><small>${count(records.length,'entry')}</small></div>
          ${blocks.length || review.length ? `<p class="hint">${[...blocks,...review].map(esc).join(' ')}</p>` : ''}
          ${records.length ? `<ol>${records.map(item => row(item, locations)).join('')}</ol>` :
            '<p>Start with a location or log an event now and link it to a stay later.</p>'}
        </section>
      </div>`
  }

  function row(item, locations) {
    const {kind, date} = item
    const stay = locations.find(l => l.id === item.stayId)
    const title = kind === 'stay' ? location(item) : kind === 'test' ? item.test : item.label
    const detail = kind === 'stay' ? [] : [
      ...(kind === 'test' ? [item.purpose, item.specimen, item.reported && 'Result ' + day(item.reported)] : [item.shared]),
      stay && location(stay), item.notes,
    ]
    return `<li>${btn('item',`
      <span class="tile ${kind}">${icon(kind)}</span><span class="record">
      <small>${day(date)}${kind === 'stay' ? ' – ' + day(item.end) : ''}</small>
      <strong>${esc(title)}</strong>
      ${item.result ? `<span class="result ${item.result}">${item.result}</span>` : ''}
      ${unlinked(item) ? '<span class="result">Link a stay</span>' : ''}
      ${detail.filter(Boolean).length ? `<small>${esc(detail.filter(Boolean).join(' · '))}</small>` : ''}
      </span>${icon('edit')}`, 'timeline-entry',item.id)}</li>`
  }

  function show(title, body, submit, onSave, secondary = '') {
    if (sheet.open) sheet.close()
    sheet.innerHTML = `<form id="entry-form">
      <header><h2 id="sheet-title">${esc(title)}</h2><button type="button" data-do="close" aria-label="Close">${icon('close')}</button></header>
      <div class="fields">${body}</div>
      <footer><p role="alert" id="error" hidden></p><div class="row">
        ${secondary || btn('close',submit ? 'Cancel' : 'Done')}
        ${submit ? `<button type="submit" class="primary">${submit}</button>` : ''}
      </div></footer></form>`
    const form = $('#entry-form')
    form.onsubmit = e => {
      e.preventDefault()
      if (!onSave) return
      const error = onSave(Object.fromEntries(new FormData(form)))
      if (error) {
        $('#error').hidden = false
        $('#error').textContent = error
      }
    }
    sheet.showModal()
    $('.fields').scrollTop = 0
    return form
  }

  function commit(message) {
    dirty = true
    sheet.close()
    render()
    flash(message)
  }
  function field(name, label, value = '', { type = 'text', required = false, max = 160, hint = '', list = [] } = {}) {
    return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" maxlength="${max}"
      placeholder="${esc(hint)}" autocomplete="off"${required ? ' required' : ''}${list.length ? ` list="choices-${name}"` : ''}>
      ${list.length ? `<datalist id="choices-${name}">${unique(list).map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>` : ''}
      </label>`
  }
  const dateField = (name, label, value, required = true) => field(name, label, value, { type:'date', required })
  const chips = (name, label, values, chosen) => `<fieldset><legend>${label}</legend><div class="chips">
    ${values.map(v => `<label><input name="${name}" type="radio" value="${esc(v)}"${chosen === v ? ' checked' : ''} required><span>${esc(v)}</span></label>`).join('')}
    </div></fieldset>`
  const required = { required:true }
  function caseForm(current) {
    let n = 1
    const suggested = () => 'P' + String(n).padStart(3,'0')
    const exists = code => people.some(p => p !== current && p.code.toLowerCase() === code.toLowerCase())
    while (exists(suggested())) n++
    show(current ? 'Edit case' : 'New case',
      field('code','Case code', current?.code || suggested(), {required:true,max:40}) +
      '<small>Use a unique code. Do not enter names or record numbers.</small>' +
      `<details${current?.cluster || current?.sub ? ' open' : ''}><summary>Cluster details (optional)</summary>
        ${field('cluster','WGS cluster',current?.cluster)}${field('sub','Subcluster',current?.sub)}</details>`,
      current ? 'Save changes' : 'Create case', data => {
        const code = data.code.trim()
        if (!code || exists(code)) return 'Enter a unique case code.'
        const p = current || { id:uid(), items:[] }
        Object.assign(p,{code,cluster:data.cluster.trim(),sub:data.sub.trim()})
        if (!current) people.push(p)
        activeId = p.id
        commit(current ? 'Case updated.' : 'Case created.')
      }, current ? btn('remove-case','Remove case','danger') : '')
  }
  function stayFields(item, previous) {
    const prior = people.flatMap(stays)
    const last = previous || stays(active()).at(-1) || prior.at(-1)
    return `${previous ? `<p class="hint">Moving from ${esc(location(previous))}. ${previous.end ? 'The previous dates stay unchanged.' : 'The move date will also close that stay.'}</p>` : ''}
      ${field('facility','Facility',item.facility ?? last?.facility,{...required,list:prior.map(s=>s.facility)})}
      <div class="pair">
        ${field('unit','Ward or unit',item.unit ?? last?.unit,{...required,list:prior.map(s=>s.unit)})}
        ${field('room','Room / bed',item.room,{hint:'If known',list:prior.map(s=>s.room)})}
      </div>
      ${dateField('date',previous ? 'Move date' : 'First day here',item.date || previous?.end)}
      ${chips('ending','Last day here',['Enter date','Same day','Still here'],item.id && !item.end ? 'Still here' : 'Enter date')}
      <div id="end-field">${dateField('end','Last day',item.end)}</div>`
  }

  function recordFields(kind, item) {
    const locations = stays(active())
    const prior = active().items.filter(i => i.kind === kind)
    const test = kind === 'test'
    const selected = names[kind]?.includes(item.label) ? item.label : item.label ? 'Other' : ''
    return `${dateField('date',test ? 'Collection date' : kind === 'care' ? 'Date of care' : 'Event date',item.date)}
      ${test ? `${chips('purpose','Purpose',LineList.purposes,item.purpose || 'Diagnostic')}
        ${field('test','Test or target',item.test,{...required,list:prior.map(t=>t.test),hint:'Test name or organism'})}
        ${chips('result','Result',LineList.results,item.result)}
        <div id="reported-field">${dateField('reported','Result date (if known)',item.reported,false)}</div>
        ${field('specimen','Specimen or site (optional)',item.specimen,{list:prior.map(t=>t.specimen)})}` :
        `${chips('choice',types[kind],names[kind],selected)}
        <div id="custom-field">${field('custom','Describe the ' + types[kind].toLowerCase(),selected === 'Other' ? item.label : '',required)}</div>
        ${kind === 'care' ? field('shared','Shared team, place or equipment code (optional)',item.shared,
          {hint:'e.g. Cart 2',list:people.flatMap(p=>p.items.map(i=>i.shared))}) : ''}`}
      <label>Related stay<select name="stayId">
        <option value="">Link later</option>
        ${locations.map(s=>`<option value="${s.id}"${s.id === item.stayId ? ' selected' : ''}>${esc(stayName(s))}</option>`).join('')}
      </select></label>
      <small id="stay-help"></small>
      ${field('notes','Decision, action or context (optional)',item.notes,{max:500,hint:'Keep details nonidentifying'})}`
  }

  function itemForm(kind, item = {}, previous = null) {
    const p = active()
    const editing = Boolean(item.id)
    const isStay = kind === 'stay'
    const form = show((previous ? 'Transfer' : (editing ? 'Edit ' : 'Add ') + types[kind].toLowerCase()) + ' · ' + p.code,
      isStay ? stayFields(item, previous) : recordFields(kind, item),
      previous ? 'Save transfer' : editing ? 'Save changes' : 'Add to timeline', data => {
        const row = { id:item.id || uid(), kind, date:data.date }
        if (isStay) {
          if (data.ending === 'Same day') data.end = data.date
          if (previous && data.date < (previous.end || previous.date)) return 'The transfer cannot precede the previous stay.'
        } else if (kind !== 'test') data.label = data.choice === 'Other' ? data.custom : data.choice
        for (const k of LineList.fields[kind]) row[k] = (data[k] || '').trim()
        const closing = previous && !previous.end
        const error = validate(row, closing ? {items:p.items.map(i=>i === previous ? {...i,end:data.date} : i)} : p)
        if (error) return error
        if (closing) previous.end = row.date
        if (editing) p.items[p.items.indexOf(item)] = row
        else p.items.push(row)
        commit(editing ? 'Entry updated.' : 'Added to ' + p.code + '.')
      }, editing ? btn('remove-item','Remove','danger',item.id) : '')

    function toggle(id, show) {
      const box = $(id)
      box.hidden = !show
      box.querySelector('input').disabled = !show
    }
    const locations = stays(p)
    const el = form.elements
    function update(target) {
      if (isStay) {
        toggle('#end-field',el.ending.value === 'Enter date')
        return
      }
      if (kind === 'test') toggle('#reported-field',el.result.value !== 'Pending')
      else toggle('#custom-field',el.choice.value === 'Other')
      const date = el.date.value
      const matches = locations.filter(s => covers(s,date))
      if (target === el.date || (!target && !item.stayId && date)) {
        el.stayId.value = matches.length === 1 ? matches[0].id : ''
      }
      const stay = locations.find(s => s.id === el.stayId.value)
      $('#stay-help').textContent = !locations.length ? 'Add a location and link this entry before export.'
        : stay ? (covers(stay,date) ? stayName(stay) : 'Outside these dates. Check the related stay.')
        : matches.length > 1 ? 'More than one stay on this date. Choose the correct one.'
        : 'Choose a stay before exporting. You can link it later.'
    }
    form.onchange = e => update(e.target)
    update()
  }

  function remove(item) {
    const p = active()
    const linked = item && p.items.filter(i=>i.stayId === item.id)
    const message = item ? 'Remove this entry from ' + p.code + '?' + (linked.length ? ' Linked entries will need another stay before export.' : '')
      : 'Remove ' + p.code + ' and its entire timeline?'
    if (!window.confirm(message)) return
    if (item) {
      p.items = p.items.filter(i=>i !== item)
      for (const event of linked) event.stayId = ''
    } else {
      people = people.filter(i=>i !== p)
      activeId = people[0]?.id
    }
    commit('Removed.')
  }

  function download(body, filename, type) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([body],{type}))
    link.download = (example ? 'example-' : '') + filename
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  function save() {
    download(JSON.stringify({format:'ipt-line-list-v1',example,people}), 'line-list-draft.json','application/json')
    dirty = false
    sheet.close()
    render()
    flash('Draft download requested. Check your files before closing.')
  }

  function careInCommon() {
    const byCode = new Map()
    for (const p of people) {
      for (const item of p.items) {
        if (item.kind !== 'care' || !item.shared) continue
        const key = item.shared.toLowerCase()
        if (!byCode.has(key)) byCode.set(key, { name:item.shared, codes:new Set() })
        byCode.get(key).codes.add(p.code)
      }
    }
    const shared = [...byCode.values()].filter(group => group.codes.size > 1)
    if (!shared.length) return ''
    return `<section class="shared"><h3>Care codes in common</h3>
      ${shared.map(g=>`<p><strong>${esc(g.name)}</strong> · ${esc([...g.codes].join(', '))}</p>`).join('')}
      <small>Review the dates and context before assuming a link.</small></section>`
  }

  function reviewList() {
    const checks = people.map(p=>({person:p,...issues(p)}))
    const blocked = checks.some(c=>c.blocks.length)
    const pending = people.flatMap(p=>p.items).filter(i=>i.result === 'Pending').length
    const countStays = people.flatMap(stays).length
    show('Review & export',`
      <p>${count(people.length,'case')} · ${count(countStays,'stay')} · ${pending} pending tests</p>
      ${blocked ? '<p class="hint">Open the flagged cases and resolve missing stays or links before exporting.</p>' :
        `${btn('csv','Patient Trace timeline CSV','primary')}
        <small>All cases, tests, care and events. A stay repeats for multiple entries. Blank end dates mean ongoing.</small>
        ${btn('locations','Stays only CSV')}
        <small>Use this file for overlap counts. It has exactly one row per location stay.</small>`}
      <p>CSV files include exact dates. Save a draft to reopen this list here.</p>
      ${btn('save','Save draft')}
      ${careInCommon()}
      <h3>Cases</h3>
      ${checks.map(({person,blocks,review})=>{
        const note = [...blocks,...review].join(' ')
        const tests = person.items.filter(i=>i.kind === 'test').sort(byDate)
        const title = blocks.length ? 'Needs attention' : review.length ? 'Check dates or rooms' : count(stays(person).length,'stay')
        const detail = tests.map(t=>`${day(t.date)} · ${t.test} · ${t.result}`).join('\n')
        return btn('review-case',`<strong>${esc(person.code)} · ${title}</strong>
          ${note ? `<span>${esc(note)}</span>` : ''}<span>${esc(detail || 'No tests recorded')}</span>`,
          note ? 'review-case' : 'review-case ready',person.id)
      }).join('')}`)
  }

  function files() {
    show('List files',`<p>A draft includes the whole list and all dates. Save it in an approved location to resume on another device.</p>
      ${people.length ? btn('save','Save draft','primary') : ''}
      ${btn('open','Open a draft')}
      ${people.length ? btn('reset',example ? 'Exit example' : 'Clear list from this tab','danger') : ''}`)
  }

  function load(next, sample) {
    people = next
    activeId = people[0]?.id
    example = sample
    dirty = false
    sheet.close()
    render()
  }
  $('#file').onchange = async event => {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    try {
      const draft = LineList.readDraft(await file.text())
      if (people.length && !confirm('Replace the current list in this tab? Save any changes first.')) return
      load(draft.people,draft.example)
    } catch {
      const error = 'Choose a valid line list JSON draft. The current list is unchanged.'
      if (sheet.open) { $('#error').textContent = error; $('#error').hidden = false }
      else flash(error)
    }
  }
  workspace.addEventListener('change',event=>{
    if (event.target.id === 'person') { activeId = event.target.value; render() }
  })
  document.addEventListener('click', event => {
    const b = event.target.closest('button[data-do]')
    if (!b) return
    const {do:action,id} = b.dataset
    const item = active()?.items.find(i=>i.id === id)
    switch (action) {
      case 'close': sheet.close(); break
      case 'new': caseForm(); break
      case 'person': caseForm(active()); break
      case 'add': itemForm(id); break
      case 'transfer': itemForm('stay',{},item); break
      case 'item': itemForm(item.kind,item); break
      case 'remove-item': remove(item); break
      case 'remove-case': remove(); break
      case 'save': save(); break
      case 'open': $('#file').click(); break
      case 'files': files(); break
      case 'example': load(LineList.exampleCases(),true); break
      case 'export': reviewList(); break
      case 'review-case': activeId = id; sheet.close(); render(); break
      case 'csv':
      case 'locations':
        download(LineList.csv(people,action === 'locations'),action === 'csv' ? 'patient-trace.csv' : 'patient-trace-stays.csv','text/csv;charset=utf-8')
        break
      case 'reset':
        if (confirm('Clear all cases in this tab? Downloaded files will stay on your device.')) load([],false)
        break
    }
  })
  window.addEventListener('beforeunload',event=>{
    if (!dirty || example) return
    event.preventDefault()
    event.returnValue = true
  })
  render()
})()
