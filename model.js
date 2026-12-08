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
  const facilityGroups = {
    inpatient: 'Hospitals and inpatient care',
    residential: 'Long-term and residential care',
    outpatient: 'Outpatient and procedural care',
    community: 'Community, home, and mobile care',
    custom: 'Custom',
  }
  const facilityTypes = {
    hospital: { label: 'Acute care hospital', group: 'inpatient',
      areas: ['Emergency department', 'Intensive care unit', 'Medical–surgical unit', 'Step-down unit', 'Operating room', 'Recovery area', 'Labor and delivery', 'Pediatric unit', 'Outpatient clinic'] },
    'critical-access': { label: 'Critical access hospital', group: 'inpatient', base: 'hospital',
      areas: ['Emergency department', 'Inpatient unit', 'Swing-bed care', 'Procedure area', 'Outpatient clinic', 'Acute care observation'] },
    ltach: { label: 'Long-term acute care hospital (LTACH)', group: 'inpatient',
      areas: ['Medical unit', 'Respiratory care unit', 'Ventilator weaning area', 'Wound care area', 'Rehabilitation area', 'Dialysis area'] },
    'inpatient-rehab': { label: 'Inpatient rehabilitation', group: 'inpatient', base: 'hospital',
      areas: ['Rehabilitation nursing unit', 'Therapy gym', 'Occupational therapy area', 'Speech therapy area', 'Dining area'] },
    'inpatient-behavioral': { label: 'Inpatient behavioral health', group: 'inpatient', base: 'hospital',
      areas: ['Admissions area', 'Inpatient unit', 'Observation area', 'Group activity area', 'Medication area'] },
    'childrens-hospital': { label: 'Children’s hospital', group: 'inpatient', base: 'hospital',
      areas: ['Pediatric unit', 'Pediatric intensive care unit', 'Neonatal intensive care unit', 'Emergency department', 'Procedure area', 'Specialty clinic'] },
    snf: { label: 'Skilled nursing facility (SNF)', group: 'residential',
      areas: ['Long-term care wing', 'Short-stay rehabilitation', 'Dining or activities area', 'Therapy gym', 'Medication area', 'Wound care area'] },
    vsnf: { label: 'Ventilator-capable skilled nursing facility (vSNF)', group: 'residential',
      areas: ['Ventilator care unit', 'Tracheostomy care area', 'Skilled nursing wing', 'Respiratory therapy area', 'Rehabilitation area', 'Shared care area'] },
    'long-term-nursing': { label: 'Long-term nursing or residential care', group: 'residential', base: 'snf',
      areas: ['Resident care wing', 'Dining area', 'Activities area', 'Medication area', 'Shared living area'] },
    'assisted-living': { label: 'Assisted living', group: 'residential', base: 'other',
      areas: ['Resident care area', 'Medication area', 'Dining area', 'Activities area', 'Shared living area'] },
    'memory-care': { label: 'Memory care', group: 'residential', base: 'other',
      areas: ['Memory care wing', 'Resident care area', 'Dining area', 'Activity area', 'Shared living area'] },
    'inpatient-hospice': { label: 'Inpatient hospice', group: 'residential', base: 'other',
      areas: ['Patient care area', 'Medication area', 'Admissions area', 'Shared care area'] },
    clinic: { label: 'Outpatient or primary care clinic', group: 'outpatient',
      areas: ['Exam area', 'Intake or triage area', 'Procedure area', 'Immunization area', 'Lab or phlebotomy area', 'Infusion area'] },
    'community-clinic': { label: 'Community or rural health clinic', group: 'outpatient', base: 'clinic',
      areas: ['Intake area', 'Exam area', 'Procedure area', 'Immunization area', 'Lab or phlebotomy area'] },
    'urgent-care': { label: 'Urgent care', group: 'outpatient', base: 'clinic',
      areas: ['Triage area', 'Exam area', 'Procedure area', 'Observation area', 'Lab or phlebotomy area'] },
    'ambulatory-surgery': { label: 'Ambulatory surgery center', group: 'outpatient', base: 'clinic',
      areas: ['Pre-op area', 'Operating room', 'Procedure room', 'Post-anesthesia care area', 'Discharge area'] },
    dialysis: { label: 'Dialysis center', group: 'outpatient', base: 'clinic',
      areas: ['Treatment stations', 'Isolation station', 'Medication preparation area', 'Patient assessment area', 'Training area'] },
    infusion: { label: 'Infusion or oncology clinic', group: 'outpatient', base: 'clinic',
      areas: ['Infusion bays', 'Injection area', 'Exam area', 'Lab or phlebotomy area', 'Procedure area'] },
    'outpatient-rehab': { label: 'Outpatient therapy or rehabilitation', group: 'outpatient', base: 'clinic',
      areas: ['Therapy gym', 'Treatment area', 'Evaluation area', 'Occupational therapy area'] },
    dental: { label: 'Dental clinic', group: 'outpatient', base: 'clinic',
      areas: ['Dental operatory', 'Hygiene area', 'Procedure area', 'Imaging area'] },
    imaging: { label: 'Imaging or diagnostic center', group: 'outpatient', base: 'clinic',
      areas: ['Patient preparation area', 'Imaging room', 'Procedure room', 'Recovery area'] },
    'home-care': { label: 'Home health or home hospice', group: 'community', base: 'other',
      areas: ['Home visit', 'Home wound care', 'Home infusion', 'Home respiratory care', 'Home therapy visit'] },
    mobile: { label: 'Mobile clinic or outreach', group: 'community', base: 'clinic',
      areas: ['Mobile exam area', 'Vaccination station', 'Screening station', 'Specimen collection area', 'Outreach site'] },
    transport: { label: 'EMS or medical transport', group: 'community', base: 'other',
      areas: ['Patient pickup', 'Transport vehicle', 'Patient handoff', 'Transfer area'] },
    'correctional-health': { label: 'Correctional healthcare', group: 'community', base: 'other',
      areas: ['Intake screening', 'Medical clinic', 'Infirmary', 'Medication area', 'Housing unit care area'] },
    other: { label: 'Other or custom', group: 'custom', areas: ['General care area', 'Shared care area', 'Treatment area'] },
  }
  const defaults = {
    facilities: [{ id: defaultFacilityId, name: 'My facility', type: 'other', areas: ['General care area'] }],
    roles: ['Nurse', 'Nursing assistant', 'Physician / APP', 'Respiratory therapist', 'Environmental services', 'Other'],
    otherRoles: [
      'Physical therapist', 'Occupational therapist', 'Speech-language pathologist', 'Pharmacist', 'Dietitian',
      'Laboratory or phlebotomy staff', 'Imaging staff', 'Dialysis technician', 'Patient transport', 'Student or trainee',
    ],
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
    return { id: key(), facilityId, area }
  }

  function setup() {
    return { version: 5, settings: structuredClone(defaults), round: round(), observations: [], headcounts: [] }
  }

  const areaKey = (facilityId, area) => JSON.stringify([facilityId, area])
  const areaLabel = (area, facilityName) => facilityName ? `${area} · ${facilityName}` : area
  const roundLocationKey = ({ roundId, facilityId, area }) => JSON.stringify([roundId, facilityId, area])

  function restoreHeadcounts(observations, headcounts) {
    const locations = new Map()
    for (const entry of observations) {
      const prior = locations.get(entry.roundId)
      if (prior === undefined) locations.set(entry.roundId, entry)
      else if (prior && roundLocationKey(prior) !== roundLocationKey(entry)) locations.set(entry.roundId, null)
    }
    // Older counts belong to the round's only recorded location.
    return headcounts.flatMap(item => {
      const entry = locations.get(item.roundId)
      return entry ? [{ ...item, facilityId: entry.facilityId, area: entry.area }] : []
    })
  }

  function restoreWorkspace(data) {
    if (!data.settings || !data.round || !Array.isArray(data.observations)) throw new Error('Unsupported workspace')
    const settings = Array.isArray(data.settings.otherRoles)
      ? data.settings : { ...data.settings, otherRoles: [...defaults.otherRoles] }
    if (Array.isArray(settings.facilities) && (settings.facilities.length || data.version === 5)) {
      if (Array.isArray(data.headcounts)) {
        if (data.version === 4 || data.version === 5) return { ...data, version: 5, settings }
        if (data.version === 3) return {
          ...data, version: 5, settings, headcounts: restoreHeadcounts(data.observations, data.headcounts),
        }
      }
      if (data.version === 2) {
        const { id, facilityId, area } = data.round
        return { ...data, version: 5, settings, round: { id, facilityId, area }, headcounts: [] }
      }
    }
    if (data.version !== 1 || !Array.isArray(data.settings.areas)) throw new Error('Unsupported workspace version')

    const { areas, roles, otherRoles, checks, minimum } = settings
    return {
      version: 5,
      settings: { roles, otherRoles, checks, minimum, facilities: [{ ...defaults.facilities[0], areas }] },
      round: { id: data.round.id, facilityId: defaultFacilityId, area: data.round.area },
      observations: data.observations.map(record => ({ ...record, facilityId: defaultFacilityId })),
      headcounts: [],
    }
  }

  const headcountKey = ({ roundId, facilityId, area, kind, role }) =>
    JSON.stringify([roundId, facilityId, area, kind, role])

  function assessedScopes(records) {
    const scopes = new Map()
    for (const { roundId, facilityId, area, kind, role, outcome } of records) {
      if (outcome === 'unclear') continue
      for (const scopeRole of ['', role]) {
        const scope = { roundId, facilityId, area, kind, role: scopeRole }
        const id = headcountKey(scope)
        if (!scopes.has(id)) scopes.set(id, { ...scope, id, total: 0 })
        scopes.get(id).total++
      }
    }
    return scopes
  }

  function evidence(records, totals, confirmed) {
    const byLocation = new Map()
    for (const record of records) {
      if (!record.personId) continue
      const location = roundLocationKey(record)
      if (!byLocation.has(location)) byLocation.set(location, new Set())
      byLocation.get(location).add(record.personId)
    }
    let distinct = 0
    for (const people of byLocation.values()) distinct = Math.max(distinct, people.size)
    // A tally covers one location, round, and measure, optionally one role.
    // It only verifies groups containing that entire scope.
    for (const { id, total } of assessedScopes(records).values()) {
      const people = confirmed.get(id)
      if (total === totals.get(id)?.total && Number.isInteger(people) && people <= total) {
        distinct = Math.max(distinct, people)
      }
    }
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

  function report(observations, filters, settings, headcounts = []) {
    const { minimum, facilities } = settings
    const facilityNames = new Map(facilities.map(({ id, name }) => [id, name]))
    const totals = assessedScopes(observations)
    const confirmed = new Map(headcounts.map(item => [headcountKey(item), item.people]))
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
      const people = evidence(records, totals, confirmed)
      if (people < minimum) return { name, hidden: true, status: people ? 'Below minimum' : 'Headcount needed' }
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
    const [nurse, assistant, physician, respiratory] = state.settings.roles
    const makeRecord = (session, role, kind, tags, outcome, time, check = '') => ({
      id: key(), roundId: session.id, facilityId: session.facilityId, area: session.area,
      role, kind, tags, outcome, check, date: localDate(time),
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
      const peopleByRole = new Map()
      for (let personNumber = 0; personNumber < size; personNumber++) {
        const role = roles[personNumber % roles.length]
        peopleByRole.set(role, (peopleByRole.get(role) ?? 0) + 1)
        for (const [step, moment] of moments.entries()) {
          const tags = [moment.id]
          if (step === 3 && personNumber % 3 === 0) tags.unshift('3')
          if (step === 2 && personNumber % 3 === 0) tags.push('6')
          const outcome = (personNumber * 3 + step + daysAgo) % 7 === 0 ? 'missed' : step === 2 ? 'wash' : 'rub'
          state.observations.push(makeRecord(session, role, 'hygiene', tags, outcome, day))
        }
        const type = area === icu ? 'airborne' : area === ed ? 'droplet' : 'contact'
        state.observations.push(makeRecord(session, role, 'precautions', [type], personNumber % 5 === 1 ? 'missed' : 'met', day, state.settings.checks[0]))
      }
      for (const kind of Object.keys(metrics)) {
        const scope = { roundId: session.id, facilityId, area, kind }
        state.headcounts.push({ ...scope, role: '', people: size })
        for (const [role, people] of peopleByRole) state.headcounts.push({ ...scope, role, people })
      }
    }
    state.round = round(hospital.id, icu)
    state.observations.push(
      makeRecord(state.round, nurse, 'hygiene', ['1'], 'rub', new Date()),
      makeRecord(state.round, respiratory, 'precautions', ['airborne'], 'met', new Date(), state.settings.checks[0]),
    )
    return state
  }

  globalThis.RoundsModel = {
    moments, precautions, outcomes, dimensions, metrics, facilityGroups, facilityTypes, localDate, key, round, setup,
    restoreWorkspace, areaKey, areaLabel, roundLocationKey, headcountKey, assessedScopes, report, example, defaults,
  }
})()
