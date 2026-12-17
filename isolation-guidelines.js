'use strict'

const isolationPrecautions = {
  standard: 'Standard only',
  contact: 'Contact',
  droplet: 'Droplet',
  airborne: 'Airborne',
  enhanced: 'Enhanced Barrier',
  specific: 'Disease-specific precautions',
}

function isolationElement(tag, text, className) {
  const element = document.createElement(tag)
  element.textContent = text ?? ''
  if (className) element.className = className
  return element
}

function isolationWords(text) {
  return text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').match(/[a-z0-9]+/g) ?? []
}

function isolationCard(entry) {
  const card = isolationElement('article', '', 'card isolation-card')
  card.append(isolationElement('h3', entry.name))
  if (entry.scope) card.append(isolationElement('p', entry.scope, 'isolation-note'))
  for (const scenario of entry.scenarios) {
    const block = isolationElement('section', '', 'isolation-scenario')
    if (scenario.context) block.append(isolationElement('h4', scenario.context))
    const badges = isolationElement('div', '', 'isolation-types')
    for (const type of scenario.precautions) {
      badges.append(isolationElement('span', isolationPrecautions[type], 'isolation-type isolation-type-' + type))
    }
    const duration = isolationElement('p', '', 'isolation-duration')
    duration.append(isolationElement('strong', 'Duration'), isolationElement('span', scenario.duration))
    block.append(badges, duration)
    if (scenario.note) block.append(isolationElement('p', scenario.note, 'isolation-note'))
    card.append(block)
  }

  const sources = isolationElement('div', '', 'isolation-source-links')
  for (const source of entry.sources ?? ['appendix']) {
    const [label, url] = isolationSources[source]
    const link = isolationElement('a', label)
    link.href = url
    sources.append(link)
  }
  card.append(sources)
  return card
}

const isolationForm = document.getElementById('isolation-form')
const isolationQuery = document.getElementById('isolation-query')
const isolationType = document.getElementById('isolation-precaution')
const isolationResults = document.getElementById('isolation-results')
const isolationCount = document.getElementById('isolation-count')
const isolationEmpty = document.getElementById('isolation-empty')
const isolationClear = document.getElementById('clear-isolation-filters')

const isolationIndex = isolationEntries.map(entry => ({
  entry,
  words: isolationWords([entry.name, entry.scope, ...(entry.aliases ?? []), ...entry.scenarios.map(scenario => scenario.context)].join(' ')),
})).sort((a, b) => a.entry.name.localeCompare(b.entry.name, 'en'))

function renderIsolationResults() {
  const query = isolationWords(isolationQuery.value)
  const type = isolationType.value
  const matches = isolationIndex.filter(({ entry, words }) =>
    query.every(term => words.some(word => word.startsWith(term))) &&
    (!type || entry.scenarios.some(scenario => scenario.precautions.includes(type))))
  isolationResults.replaceChildren(...matches.map(({ entry }) => isolationCard(entry)))
  const count = `${matches.length} ${matches.length === 1 ? 'condition' : 'conditions'}`
  isolationCount.textContent = type && matches.length ? `${count} · All scenarios shown for each match.` : count
  isolationEmpty.hidden = matches.length > 0
  isolationClear.hidden = !isolationQuery.value && !type
}

isolationForm.addEventListener('submit', event => {
  event.preventDefault()
  renderIsolationResults()
})
isolationQuery.addEventListener('input', renderIsolationResults)
isolationType.addEventListener('change', renderIsolationResults)
isolationClear.addEventListener('click', () => {
  isolationQuery.value = ''
  isolationType.value = ''
  renderIsolationResults()
  isolationQuery.focus()
})
for (const shortcut of isolationForm.querySelectorAll('[data-isolation-search]')) {
  shortcut.addEventListener('click', () => {
    isolationQuery.value = shortcut.dataset.isolationSearch
    isolationType.value = ''
    renderIsolationResults()
  })
}

renderIsolationResults()
