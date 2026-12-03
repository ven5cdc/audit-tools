(() => {
  'use strict'

  const moments = [
    { id: '1', label: 'Before touching a patient' },
    { id: '2', label: 'Before a clean or aseptic procedure' },
    { id: '3', label: 'After risk of body fluid exposure' },
    { id: '4', label: 'After touching a patient' },
    { id: '5', label: 'After touching patient surroundings' },
    { id: '6', label: 'After glove removal' },
  ]
  const precautions = [
    { id: 'contact', label: 'Contact' },
    { id: 'droplet', label: 'Droplet' },
    { id: 'airborne', label: 'Airborne' },
  ]
  const outcomes = {
    rub: 'Hand rub',
    wash: 'Soap & water',
    met: 'Met',
    missed: 'Missed',
    unclear: 'Unable to assess',
  }
  const dimensions = {
    facility: 'Facility',
    area: 'Ward or area',
    role: 'Role',
    moment: 'Hand hygiene moment',
    precaution: 'Precaution type',
    check: 'Precaution check',
  }
  const metrics = { hygiene: 'Hand hygiene', precautions: 'Precautions' }

  const defaultFacilityId = 'initial-facility'
  const facilityTypes = {
    hospital: { label: 'Hospital', areas: ['Emergency department', 'Intensive care unit', 'Medical–surgical unit', 'Outpatient clinic'] },
    ltach: { label: 'LTACH', areas: ['Medical unit', 'Respiratory care unit', 'Rehabilitation area'] },
    snf: { label: 'SNF', areas: ['Long-term care wing', 'Short-stay rehabilitation', 'Dining or activities area'] },
    vsnf: { label: 'vSNF', areas: ['Ventilator care unit', 'Skilled nursing wing', 'Rehabilitation area'] },
    clinic: { label: 'Outpatient or clinic', areas: ['Exam area', 'Procedure area', 'Infusion area'] },
    other: { label: 'Other or custom', areas: ['General care area'] },
  }
  const defaults = {
    facilities: [{ id: defaultFacilityId, name: 'My facility', type: 'other', areas: facilityTypes.other.areas }],
    roles: ['Nurse', 'Physician / APP', 'Nursing assistant', 'Respiratory therapist', 'Environmental services', 'Other'],
    checks: ['PPE on before entry', 'Correct PPE in use', 'PPE removed as required', 'Room or door setup', 'Patient transport', 'Other posted step'],
    minimum: 5,
  }

  function key() {
    return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('')
  }

  function localDate(date = new Date()) {
    const part = value => String(value).padStart(2, '0')
    return [date.getFullYear(), part(date.getMonth() + 1), part(date.getDate())].join('-')
  }

  function round(facilityId = defaultFacilityId, area = '') {
    return { id: key(), facilityId, area, people: [], nextNumber: 1 }
  }

  function setup() {
    return { version: 2, settings: structuredClone(defaults), round: round(), observations: [] }
  }

  function restoreWorkspace(data) {
    if (!data.settings || !data.round || !Array.isArray(data.observations)) throw new Error('Unsupported workspace')
    if (data.version === 2 && Array.isArray(data.settings.facilities) && data.settings.facilities.length) return data
    if (data.version !== 1 || !Array.isArray(data.settings.areas)) throw new Error('Unsupported workspace version')

    const { areas, roles, checks, minimum } = data.settings
    return {
      version: 2,
      settings: { roles, checks, minimum, facilities: [{ ...defaults.facilities[0], areas }] },
      round: { ...data.round, facilityId: defaultFacilityId },
      observations: data.observations.map(record => ({ ...record, facilityId: defaultFacilityId })),
    }
  }

  function evidence(records) {
    const byRound = new Map()
    for (const { roundId, personId } of records) {
      if (!byRound.has(roundId)) byRound.set(roundId, new Set())
      byRound.get(roundId).add(personId)
    }
    let distinct = 0
    for (const people of byRound.values()) distinct = Math.max(distinct, people.size)
    return distinct
  }

  const areaKey = (facilityId, area) => JSON.stringify([facilityId, area])
  const areaLabel = (area, facilityName) => facilityName ? `${area} · ${facilityName}` : area

  function groupValues(record, dimension) {
    if (dimension === 'moment') {
      return moments.filter(moment => record.tags.includes(moment.id)).map(moment => moment.label)
    }
    if (dimension === 'precaution') {
      return precautions.filter(type => record.tags.includes(type.id)).map(type => type.label)
    }
    return [record[dimension]]
  }

  function report(observations, filters, settings) {
    const { minimum, facilities } = settings
    const facilityNames = new Map(facilities.map(({ id, name }) => [id, name]))
    const groups = new Map()
    for (const record of observations) {
      if (record.kind !== filters.metric || record.outcome === 'unclear') continue
      if (filters.facility && record.facilityId !== filters.facility) continue
      const locationKey = areaKey(record.facilityId, record.area)
      if (filters.area && locationKey !== filters.area) continue
      if (filters.from && record.date < filters.from) continue
      if (filters.to && record.date > filters.to) continue
      const facilityName = facilityNames.get(record.facilityId)
      const items = filters.group === 'facility'
        ? [[record.facilityId, facilityName]]
        : filters.group === 'area'
          ? [[locationKey, areaLabel(record.area, !filters.facility && facilities.length > 1 ? facilityName : '')]]
          : groupValues(record, filters.group).map(value => [value, value])
      for (const [id, name] of items) {
        if (!groups.has(id)) groups.set(id, { name, records: [] })
        groups.get(id).records.push(record)
      }
    }
    const rows = [...groups.values()].map(({ name, records }) => {
      const people = evidence(records)
      if (people < minimum) return { name, hidden: true }
      const met = records.filter(record => record.outcome !== 'missed').length
      return { name, people, total: records.length, met, rate: met / records.length }
    })
    const order = { moment: moments, precaution: precautions }[filters.group]
    return rows.sort((a, b) => order
      ? order.findIndex(item => item.label === a.name) - order.findIndex(item => item.label === b.name)
      : a.name.localeCompare(b.name))
  }

  function example() {
    const state = setup()
    const hospital = { id: 'example-hospital', name: 'Example Hospital', type: 'hospital', areas: [...facilityTypes.hospital.areas] }
    const nursing = { id: 'example-snf', name: 'Example Nursing Center', type: 'snf', areas: [...facilityTypes.snf.areas] }
    state.settings.facilities = [hospital, nursing]
    const [ed, icu, medical] = hospital.areas
    const [nurse, physician, assistant, respiratory] = state.settings.roles
    const makeRecord = (session, person, kind, tags, outcome, time, check = '') => ({
      id: key(), roundId: session.id, personId: person.id, facilityId: session.facilityId, area: session.area,
      role: person.role, kind, tags, outcome, check, date: localDate(time),
    })
    const samples = [
      [hospital.id, ed, 7, 2], [hospital.id, icu, 6, 3], [hospital.id, medical, 8, 5],
      [nursing.id, nursing.areas[0], 6, 7], [nursing.id, nursing.areas[1], 2, 9],
    ]
    const roles = [nurse, physician, assistant, respiratory]
    for (const [facilityId, area, size, daysAgo] of samples) {
      const session = round(facilityId, area)
      const day = new Date()
      day.setDate(day.getDate() - daysAgo)
      for (let personNumber = 0; personNumber < size; personNumber++) {
        const person = { id: key(), role: roles[personNumber % roles.length] }
        for (const [step, moment] of moments.entries()) {
          const tags = [moment.id]
          if (step === 3 && personNumber % 3 === 0) tags.unshift('3')
          if (step === 2 && personNumber % 3 === 0) tags.push('6')
          const outcome = (personNumber * 3 + step + daysAgo) % 7 === 0 ? 'missed' : step === 2 ? 'wash' : 'rub'
          state.observations.push(makeRecord(session, person, 'hygiene', tags, outcome, day))
        }
        const type = area === icu ? 'airborne' : area === ed ? 'droplet' : 'contact'
        state.observations.push(makeRecord(session, person, 'precautions', [type], personNumber % 5 === 1 ? 'missed' : 'met', day, state.settings.checks[0]))
      }
    }
    state.round = round(hospital.id, icu)
    state.round.people = [
      { id: key(), number: 1, role: nurse },
      { id: key(), number: 2, role: respiratory },
      { id: key(), number: 3, role: physician },
    ]
    state.round.nextNumber = 4
    state.observations.push(
      makeRecord(state.round, state.round.people[0], 'hygiene', ['1'], 'rub', new Date()),
      makeRecord(state.round, state.round.people[1], 'precautions', ['airborne'], 'met', new Date(), state.settings.checks[0]),
    )
    return state
  }

  globalThis.RoundsModel = {
    moments, precautions, outcomes, dimensions, metrics, facilityTypes, localDate, key, round, setup,
    restoreWorkspace, areaKey, areaLabel, report, example,
  }
})()
