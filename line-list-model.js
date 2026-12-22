(() => {
  'use strict'

  const purposes = ['Diagnostic', 'Screening']
  const results = ['Positive', 'Negative', 'Pending', 'Inconclusive']
  const fields = {
    stay: ['facility', 'unit', 'room', 'end'],
    test: ['stayId', 'purpose', 'test', 'specimen', 'result', 'reported', 'notes'],
    care: ['stayId', 'label', 'shared', 'notes'],
    event: ['stayId', 'label', 'notes'],
  }
  const uid = () => crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
  const stays = person => person.items.filter(item => item.kind === 'stay').sort(byDate)
  const byDate = (a, b) => a.date.localeCompare(b.date)
  const covers = (stay, date) => date >= stay.date && (!stay.end || date <= stay.end)
  const dateOK = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value

  function validate(item, person) {
    if (!dateOK(item.date)) return 'Choose the exact date.'
    if (item.kind === 'stay') {
      if (!item.facility || !item.unit) return 'Enter a facility and unit or ward.'
      if (item.end && (!dateOK(item.end) || item.end < item.date)) return 'The last day must be on or after the first day.'
      for (const stay of person.items) {
        if (stay.kind !== 'stay' || stay.id === item.id) continue
        if (!stay.end && !item.end) return 'Close the current stay or choose Transfer to move to another room.'
        if (stay.date === item.date && stay.end === item.end &&
          ['facility', 'unit', 'room'].every(k => item[k].toLowerCase() === stay[k].toLowerCase())) return 'That stay is already on the timeline.'
      }
    } else if (item.kind === 'test') {
      if (!item.test || !purposes.includes(item.purpose) || !results.includes(item.result)) return 'Enter the test, its purpose and the result.'
      if (item.reported && (!dateOK(item.reported) || item.reported < item.date || item.result === 'Pending')) return 'Check the result date. It cannot precede collection or apply to a pending test.'
    } else if (!item.label) return 'Choose or enter a description.'
    return ''
  }

  function issues(person) {
    const locations = stays(person)
    const missing = person.items.filter(item => item.kind !== 'stay' && !locations.some(s => s.id === item.stayId))
    const blocks = [], review = []
    if (!locations.length) blocks.push('Add a location with an exact start date.')
    if (missing.length) blocks.push('Link ' + missing.length + (missing.length === 1 ? ' entry' : ' entries') + ' to a stay.')
    if (locations.some(s => !s.room)) review.push('Room missing. Room-level comparisons will be limited.')
    // Transfers can share a day. Flag intervals that overlap beyond that boundary.
    if (locations.some((s, i) => i && (!locations[i - 1].end || locations[i - 1].end > s.date))) review.push('Check overlapping location dates.')
    if (person.items.some(i => i.stayId && locations.some(s => s.id === i.stayId && !covers(s, i.date)))) {
      review.push('Check entries dated outside their related stay.')
    }
    return { blocks, review }
  }

  // Only accept drafts produced by this app. Never merge arbitrary file keys into live state.
  function readDraft(text) {
    const raw = JSON.parse(text)
    const ids = new Set(), codes = new Set()
    const check = ok => { if (!ok) throw Error('Invalid draft') }
    const id = value => {
      check(typeof value === 'string' && /^[a-z0-9-]{1,64}$/i.test(value) && !ids.has(value))
      ids.add(value)
      return value
    }
    const clean = (v, n = 160) => {
      check(typeof v === 'string' && v.length <= n && !/[\x00-\x1f]/.test(v))
      return v.trim()
    }
    check(raw.format === 'ipt-line-list-v1' && Array.isArray(raw.people) && raw.people.length)
    const people = raw.people.map(source => {
      const p = { id: id(source.id), code: clean(source.code, 40), cluster: clean(source.cluster), sub: clean(source.sub), items: [] }
      check(p.code && !codes.has(p.code.toLowerCase()) && Array.isArray(source.items))
      codes.add(p.code.toLowerCase())
      for (const input of source.items) {
        check(typeof input.kind === 'string' && Object.hasOwn(fields, input.kind))
        const item = { id: id(input.id), kind: input.kind, date: clean(input.date, 10) }
        for (const k of fields[item.kind]) item[k] = clean(input[k], k === 'notes' ? 500 : 160)
        check(!validate(item, p))
        p.items.push(item)
      }
      const keys = new Set(stays(p).map(s => s.id))
      check(p.items.every(i => !i.stayId || keys.has(i.stayId)))
      return p
    })
    return { people, example: raw.example === true }
  }

  const headers = ['patient','facility','unit','location','admission','discharge','wgs_cluster','subcluster']
  const details = ['test_date','test_type','event','event_date','record_type','test_name','result','specimen','result_date','shared_code','notes']
  function activityFields(item) {
    if (!item) return ['', '', '', '', 'stay', '', '', '', '', '', '']
    if (item.kind === 'test') {
      const type = item.purpose === 'Diagnostic' ? 'Clinical' : 'Screening'
      // Patient Trace reads the purpose from test_type and has no native result field.
      const result = item.result + ' · ' + item.test
      return [item.date, type + ' · ' + item.result, item.reported ? result : '', item.reported,
        'test', item.test, item.result, item.specimen, item.reported, '', item.notes]
    }
    const label = [item.label, item.shared, item.notes].filter(Boolean).join(' · ')
    return ['', '', label, item.date, item.kind, '', '', '', '', item.shared || '', item.notes]
  }

  function csvCell(value) {
    let text = String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim()
    if (/^[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"','""') + '"'
  }

  function csv(people, locationsOnly = false) {
    if (!people.length || people.some(person => issues(person).blocks.length)) throw Error('Resolve missing stay links before exporting.')
    const lines = [locationsOnly ? headers : [...headers, ...details]]
    for (const person of people) {
      const grouped = new Map(stays(person).map(stay => [stay.id, []]))
      for (const item of person.items) if (item.kind !== 'stay') grouped.get(item.stayId).push(item)
      for (const stay of stays(person)) {
        const prefix = [person.code, stay.facility, stay.unit, stay.room, stay.date, stay.end, person.cluster, person.sub]
        if (locationsOnly) lines.push(prefix)
        else {
          const items = grouped.get(stay.id).sort(byDate)
          if (!items.length) items.push(null)
          for (const item of items) lines.push([...prefix, ...activityFields(item)])
        }
      }
    }
    return '\uFEFF' + lines.map(line => line.map(csvCell).join(',')).join('\r\n') + '\r\n'
  }

  function exampleCases() {
    function sample(code, room, start) {
      const first = uid(), second = uid()
      return { id: uid(), code, cluster: '', sub: '', items: [
        { id:first, kind:'stay', date:start, end:'2026-02-08', facility:'Example center', unit:'North', room },
        { id:uid(), kind:'test', date:start, stayId:first, purpose:'Screening', test:'Test A', specimen:'Swab', result:'Negative', reported:start, notes:'' },
        { id:uid(), kind:'care', date:'2026-02-07', stayId:first, label:'Wound care', shared:'Cart 2', notes:'' },
        { id:second, kind:'stay', date:'2026-02-08', end:'2026-02-12', facility:'Example center', unit:'South', room:room === '101A' ? '206' : '210' },
        { id:uid(), kind:'test', date:'2026-02-10', stayId:second, purpose:'Diagnostic', test:'Test A', specimen:'Swab', result:'Positive', reported:'2026-02-11', notes:'' },
        { id:uid(), kind:'event', date:'2026-02-11', stayId:second, label:'Notification', notes:'Review started' },
      ] }
    }
    return [sample('P001','101A','2026-02-04'),sample('P002','101B','2026-02-06')]
  }

  globalThis.LineList = { purposes, results, uid, stays, byDate, covers, fields, validate, issues, readDraft, csv, exampleCases }
})()
