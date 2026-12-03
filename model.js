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
    area: 'Facility area',
    service: 'Service line',
    role: 'Role',
    moment: 'Hand hygiene moment',
    precaution: 'Precaution type',
    check: 'Precaution check',
  }
  const metrics = { hygiene: 'Hand hygiene', precautions: 'Precautions' }

  const defaults = {
    areas: ['Emergency department', 'Intensive care unit', 'Medical–surgical unit', 'Outpatient clinic'],
    roles: ['Nurse', 'Physician / APP', 'Nursing assistant', 'Respiratory therapist', 'Environmental services', 'Other'],
    services: ['Emergency medicine', 'Critical care', 'Medicine', 'Surgery', 'Rehabilitation', 'Environmental services', 'Other'],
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

  function round(area = '') {
    return { id: key(), area, people: [], nextNumber: 1 }
  }

  function setup() {
    return { version: 1, settings: structuredClone(defaults), round: round(), observations: [] }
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

  function groupValues(record, dimension) {
    if (dimension === 'moment') {
      return moments.filter(moment => record.tags.includes(moment.id)).map(moment => moment.label)
    }
    if (dimension === 'precaution') {
      return precautions.filter(type => record.tags.includes(type.id)).map(type => type.label)
    }
    return [record[dimension]]
  }

  function report(observations, filters, minimum) {
    const groups = new Map()
    for (const record of observations) {
      if (record.kind !== filters.metric || record.outcome === 'unclear') continue
      if (filters.area && record.area !== filters.area) continue
      if (filters.from && record.date < filters.from) continue
      if (filters.to && record.date > filters.to) continue
      for (const value of groupValues(record, filters.group)) {
        if (!groups.has(value)) groups.set(value, [])
        groups.get(value).push(record)
      }
    }
    const rows = [...groups.entries()].map(([name, records]) => {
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
    const [ed, icu, medical] = state.settings.areas
    const [nurse, physician, assistant, respiratory] = state.settings.roles
    const [emergency, critical, medicine, surgery] = state.settings.services
    const makeRecord = (session, person, kind, tags, outcome, time, check = '') => ({
      id: key(), roundId: session.id, personId: person.id, area: session.area,
      role: person.role, service: person.service, kind, tags, outcome, check, date: localDate(time),
    })
    const samples = [
      [ed, emergency, 7, 2], [icu, critical, 6, 3], [medical, medicine, 8, 5],
      [medical, surgery, 2, 7], [ed, emergency, 6, 9],
    ]
    const roles = [nurse, physician, assistant, respiratory]
    for (const [area, service, size, daysAgo] of samples) {
      const session = round(area)
      const day = new Date()
      day.setDate(day.getDate() - daysAgo)
      for (let personNumber = 0; personNumber < size; personNumber++) {
        const person = { id: key(), role: roles[personNumber % roles.length], service }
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
    state.round = round(icu)
    state.round.people = [
      { id: key(), number: 1, role: nurse, service: critical },
      { id: key(), number: 2, role: respiratory, service: critical },
      { id: key(), number: 3, role: physician, service: medicine },
    ]
    state.round.nextNumber = 4
    state.observations.push(
      makeRecord(state.round, state.round.people[0], 'hygiene', ['1'], 'rub', new Date()),
      makeRecord(state.round, state.round.people[1], 'precautions', ['airborne'], 'met', new Date(), state.settings.checks[0]),
    )
    return state
  }

  globalThis.RoundsModel = { moments, precautions, outcomes, dimensions, metrics, localDate, key, round, setup, report, example }
})()
