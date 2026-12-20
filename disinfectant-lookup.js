'use strict'

const registrationPattern = String.raw`\d{1,6}[ \t]*-[ \t]*\d{1,5}(?:[ \t]*-[ \t]*\d{1,6})?`
const registrationPrefix = String.raw`\bE\.?P\.?A\.?\s+REG(?:ISTRATION)?\.?\s*(?:NO\.?|NUMBER|#)?[\s:#]*`
const browsePageSize = 20
const featuredListIds = ['H', 'P', 'K', 'G']

const listNotes = {
  B: 'The table is for surface disinfectant claims. Use facility TB precautions for respiratory exposure.',
  G: 'EPA lists norovirus claims using feline calicivirus as a surrogate. Follow the norovirus directions on the product label.',
  H: 'MRSA and VRE have separate contact times. A row may carry only one of the claims.',
  K: 'Check the directions for C. difficile spores. Other disinfectant directions on the same label may have different contact times.',
  L: 'Use EPA’s current Ebola guidance and your facility protocol when selecting a product.',
  M: 'Check the intended use site carefully. Listings include products for animal housing and other settings.',
  N: 'Use the label directions for the virus EPA identifies in the listing, including preparation and contact time.',
  P: 'Use the directions specifically for C. auris on the product label.',
  Q: 'A List Q entry describes emerging viral pathogen eligibility. Verify EPA’s current activation, target virus tier, and referenced directions.',
  S: 'HIV, hepatitis B, and hepatitis C have separate contact times. Choose the claim for the pathogen you need.'
}

function normalizeDashes(text) {
  return text.replace(/[‐‑‒–—−]/g, '-')
}

function normalizeRegistration(text) {
  const number = normalizeDashes(text.trim()).replace(new RegExp('^' + registrationPrefix, 'i'), '')
  if (!new RegExp('^' + registrationPattern + '$').test(number)) return null
  const parts = number.split('-').map(part => part.trim().replace(/^0+(?=\d)/, ''))
  if (parts.some(part => part === '0')) return null
  return { full: parts.join('-'), primary: parts.slice(0, 2).join('-'), distributor: parts[2] || '' }
}

function scanRegistrationNumbers(text) {
  const pattern = new RegExp(registrationPrefix + '(' + registrationPattern + ')(?![\\w-])', 'gi')
  const matches = Array.from(scanText(text).matchAll(pattern), match => normalizeRegistration(match[1])?.full)
  return [...new Set(matches.filter(Boolean))]
}

function scanText(text) {
  return normalizeDashes(text.normalize('NFKC')).replace(/\s*-\s*/g, '-')
}

function knownScanNumbers(text, isListed) {
  const pattern = new RegExp('(?:^|[^\\w-])(' + registrationPattern + ')(?![\\w-])', 'g')
  // An establishment number can resemble a registration, including a listed one.
  const candidates = scanText(text).replace(/\bEST(?:ABLISHMENT)?\.?\s*(?:NO\.?|NUMBER|#)?[\s:#]*\d+(?:-\d+)+/gi, ' ')
  const numbers = Array.from(candidates.matchAll(pattern), match => normalizeRegistration(match[1]))
  return [...new Set(numbers.filter(number => number && isListed(number.primary)).map(number => number.full))]
}

function contactTime(value) {
  const time = String(value ?? '').trim()
  if (!time || /^(?:n[/.]?a\.?|none|not applicable|[-–—])$/i.test(time)) return 'No time listed'
  if (/^\d*\.?\d+$/.test(time) && Number(time) > 0) {
    const conversions = { 0.17: '10 sec', 0.25: '15 sec', 0.5: '30 sec' }
    return conversions[Number(time)] || time + ' min'
  }
  return time
}

function includesHealthcare(sites) {
  return String(sites).split(/[;,]/).some(site => /^(?:hospitals?|health\s*care)(?:\s*\([^)]*\))?$/i.test(site.trim()))
}

function labelUrl(registration) {
  return 'https://ordspub.epa.gov/ords/pesticides/f?p=PPLS:102:::NO::P102_REG_NUM:' + encodeURIComponent(registration)
}

function element(tag, value, className) {
  const node = document.createElement(tag)
  if (value) node.textContent = value
  if (className) node.className = className
  return node
}

function link(value, href) {
  const anchor = element('a', value)
  anchor.href = href
  anchor.target = '_blank'
  anchor.rel = 'noopener noreferrer'
  return anchor
}

function detail(label, value) {
  const row = element('div')
  row.append(element('dt', label), element('dd', value || 'Refer to product label'))
  return row
}

function productCard(product, list, selectedTimes = product.times) {
  const card = element('article', '', 'disinfectant-product')
  card.append(element('div', 'List ' + list.id + ' · ' + list.name, 'disinfectant-claim'), element('h3', product.name))

  const times = element('div', '', 'contact-times')
  const timeValues = element('dl')
  timeValues.append(...selectedTimes.map(time => detail(time.name, contactTime(time.value))))
  times.append(element('h4', 'Wet contact time · EPA table'), timeValues)
  if (selectedTimes.some(time => /laundry|nonporous/i.test(time.value))) {
    times.append(element('p', 'EPA lists these values in minutes unless shown otherwise.', 'disinfectant-help'))
  }
  card.append(times)

  const hasHealthcare = includesHealthcare(product.sites)
  card.append(element('p',
    hasHealthcare ? 'Healthcare use listed. Confirm your exact site and surface on the label.' :
      'Check the label for healthcare use at your intended site.',
    'healthcare-note ' + (hasHealthcare ? 'listed' : 'review')))

  const details = element('dl', '', 'product-details')
  details.append(
    detail('EPA Reg. No.', product.registration),
    detail('Company', product.company),
    detail('Active ingredients', product.ingredient),
    detail('Formulation', product.form),
    detail('Surfaces', product.surfaces),
    detail('Use sites', product.sites)
  )
  if (list.id === 'N' || list.id === 'Q') details.append(detail('Follow label directions for', product.directions))
  if (list.id === 'N') details.append(detail('List N basis', product.basis))
  if (list.id === 'Q') {
    const tiers = product.tiers.map((value, index) => 'Tier ' + (index + 1) + ' · ' + (value || 'Not specified'))
    details.append(detail('EPA tier eligibility', tiers.join(' / ')))
  }
  card.append(details)
  if (list.id === 'Q' || selectedTimes !== product.times) card.append(element('p', listNotes[list.id], 'disinfectant-help'))

  const links = element('div', '', 'product-links')
  links.append(link('EPA label records ↗', labelUrl(product.registration)), link('Current EPA List ' + list.id + ' ↗', list.source))
  card.append(links)
  return card
}

function claimsByPathogen(matches) {
  const pathogens = new Map()
  const emerging = []
  for (const { list, product } of matches) {
    if (list.id === 'Q') {
      emerging.push({ list, product, times: product.times })
      continue
    }
    for (const time of product.times) {
      if (product.times.length > 1 && contactTime(time.value) === 'No time listed') continue
      if (!pathogens.has(time.name)) pathogens.set(time.name, { name: time.name, rows: [] })
      pathogens.get(time.name).rows.push({ list, product, times: [time] })
    }
  }
  return { pathogens: [...pathogens.values()], emerging }
}

function listMatchGrid(lists, matchedIds) {
  const grid = element('ul', '', 'epa-list-grid')
  grid.setAttribute('role', 'list')
  for (const list of lists) {
    const matched = matchedIds.has(list.id)
    const card = link('', list.source)
    card.append(
      element('strong', 'List ' + list.id),
      element('span', matched ? 'Yes' : 'No', 'epa-list-status' + (matched ? ' listed' : '')),
      element('span', list.id === 'H' ? 'MRSA and/or VRE' : list.id === 'Q' ? 'Emerging virus eligibility' : list.name, 'epa-list-pathogen'),
    )
    const item = element('li')
    item.append(card)
    grid.append(item)
  }
  return grid
}

function listCoverage(lists, matches, checked) {
  const matchedIds = new Set(matches.map(({ list }) => list.id))
  const featured = featuredListIds.map(id => lists.find(list => list.id === id)).filter(Boolean)
  const remaining = lists.filter(list => !featuredListIds.includes(list.id)).sort((a, b) => a.id.localeCompare(b.id))
  const section = element('section', '', 'epa-list-coverage')
  const title = element('h3', 'EPA list matches')
  title.id = 'epa-list-coverage-title'
  section.setAttribute('aria-labelledby', title.id)
  const note = '“No” means this registration wasn’t found in the app’s EPA snapshot.'
  section.append(title, element('p', checked ? 'EPA tables checked ' + checked + '. ' + note : note, 'disinfectant-help'))
  if (featured.length) section.append(listMatchGrid(featured, matchedIds))
  if (remaining.length) {
    const more = element('details', '', 'epa-more-lists')
    more.append(element('summary', 'More EPA lists'), listMatchGrid(remaining, matchedIds))
    section.append(more)
  }
  return section
}

function previewContactTime(rows) {
  const times = rows.flatMap(({ times }) => times.map(({ value }) => {
    const raw = String(value ?? '').trim()
    const statedSeconds = /^(\d+) seconds?(?: \(\d*\.?\d+ minutes?\))?$/.exec(raw)
    const minutes = /^(\d*\.?\d+) \((?:\d+ minutes?(?: & \d+ seconds?)?|\d+ seconds?)\)$/.exec(raw)
    const text = statedSeconds ? statedSeconds[1] + ' sec' : contactTime(minutes?.[1] ?? raw)
    const duration = /^(\d*\.?\d+) (min|sec)$/.exec(text)
    const seconds = duration ? Number(duration[1]) * (duration[2] === 'min' ? 60 : 1) : Infinity
    return { text, seconds }
  }))
  const distinct = new Set(times.map(time => time.seconds))
  if (distinct.size > 1 || times.some(({ text }) => /laundry|nonporous/i.test(text))) {
    return { label: 'Varies by use', seconds: Infinity }
  }
  const time = times[0]
  return Number.isFinite(time?.seconds)
    ? { label: time.text + ' wet time', seconds: time.seconds }
    : { label: 'See label for time', seconds: Infinity }
}

function startDisinfectantLookup() {
  const byId = id => document.getElementById(id)
  const form = byId('registration-form')
  const registrationInput = byId('registration')
  const formError = byId('registration-error')
  const lookupStatus = byId('lookup-status')
  const lookupResults = byId('lookup-results')
  const listSelect = byId('list-select')
  const listFilter = byId('list-filter')
  const healthcareFilter = byId('healthcare-filter')
  const browseStatus = byId('browse-status')
  const browseResults = byId('browse-results')
  const showMore = byId('show-more')
  const data = window.epaDisinfectants
  const lists = data?.lists ?? []
  const byRegistration = new Map()
  for (const list of lists) {
    const option = element('option', 'List ' + list.id + ' · ' + list.name)
    option.value = list.id
    listSelect.append(option)
    for (const product of list.products) {
      if (!byRegistration.has(product.registration)) byRegistration.set(product.registration, [])
      byRegistration.get(product.registration).push({ list, product })
    }
  }
  const checked = data?.checked ? new Date(data.checked + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'long' }) : ''
  if (checked) byId('data-date').textContent = 'EPA tables checked ' + checked + '. Open the current EPA lists to verify updates.'
  const getClaims = primary => claimsByPathogen(byRegistration.get(primary) ?? [])
  const pathogenDialog = byId('pathogen-dialog')
  let pathogenTrigger
  byId('close-pathogen-dialog').addEventListener('click', () => pathogenDialog.close())
  pathogenDialog.addEventListener('close', () => pathogenTrigger?.focus({ preventScroll: true }))

  function openLookup(registration) {
    showView('lookup-view')
    registrationInput.value = registration
    if (!lists.length) return
    form.requestSubmit()
    const heading = lookupResults.querySelector('h2')
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      lookupResults.scrollIntoView({ block: 'start' })
    }
  }

  const facilityReport = DisinfectantReport.connect({
    byId, element, link, labelUrl, normalizeRegistration, getClaims, snapshotDate: checked, openLookup,
  })

  function showPathogen(trigger, title, rows) {
    pathogenTrigger = trigger
    byId('pathogen-dialog-title').textContent = title
    byId('pathogen-details').replaceChildren(...rows.map(({ product, list, times }) => productCard(product, list, times)))
    pathogenDialog.showModal()
  }

  function pathogenTiles({ pathogens, emerging }) {
    const section = element('section', '', 'pathogen-section')
    if (pathogens.length) {
      section.append(element('h3', 'Pathogens'))
      const guidance = element('p', '', 'wet-time-guidance')
      guidance.append(element('strong', 'Use the longest applicable wet contact time.'),
        ' For multiple target pathogens, use the longest time on the product label when the other use directions are the same. Follow the label for each target if the directions differ.')
      section.append(guidance)
      const grid = element('div', '', 'pathogen-tiles')
      const sorted = pathogens.map(pathogen => ({ ...pathogen, preview: previewContactTime(pathogen.rows) }))
        .sort((a, b) => a.preview.seconds - b.preview.seconds || a.name.localeCompare(b.name))
      for (const { name, rows, preview } of sorted) {
        const tile = element('button', '', 'pathogen-tile')
        tile.type = 'button'
        tile.setAttribute('aria-haspopup', 'dialog')
        const sources = [...new Set(rows.map(({ list }) => 'List ' + list.id))]
        tile.append(
          element('strong', name),
          element('span', preview.label, 'pathogen-time'),
          element('span', sources.join(' · '), 'disinfectant-claim'),
        )
        tile.addEventListener('click', () => showPathogen(tile, name, rows))
        grid.append(tile)
      }
      section.append(grid)
    }
    if (emerging.length) {
      const button = element('button', 'Check emerging virus eligibility · List Q', 'button')
      button.type = 'button'
      button.setAttribute('aria-haspopup', 'dialog')
      button.addEventListener('click', () => showPathogen(button, 'Emerging virus eligibility', emerging))
      section.append(button)
    }
    return section
  }

  function clearLookup() {
    registrationInput.removeAttribute('aria-invalid')
    formError.textContent = ''
    lookupStatus.textContent = ''
    lookupResults.replaceChildren()
  }

  registrationInput.addEventListener('input', clearLookup)
  form.addEventListener('submit', event => {
    event.preventDefault()
    clearLookup()
    const registration = normalizeRegistration(registrationInput.value)
    if (!registration) {
      registrationInput.setAttribute('aria-invalid', 'true')
      formError.textContent = 'Enter the two or three number groups from EPA Reg. No. Use dashes between groups.'
      registrationInput.focus()
      return
    }
    registrationInput.value = registration.full
    const matches = byRegistration.get(registration.primary) ?? []
    const claims = getClaims(registration.primary)
    const count = claims.pathogens.length
    lookupStatus.textContent = count
      ? count + (count === 1 ? ' pathogen match' : ' pathogen matches') + ' in this EPA snapshot.'
      : matches.length ? 'See the EPA list matches below.' : 'No match for ' + registration.full + ' in the EPA lists in this snapshot.'

    const summary = element('section', '', 'disinfectant-summary')
    const productName = (matches.find(({ list }) => list.id === 'N') ?? matches[0])?.product.name
    summary.append(element('h2', productName || 'EPA Reg. No. ' + registration.full))
    if (productName) summary.append(element('p', 'EPA Reg. No. ' + registration.full, 'disinfectant-help'))
    if (registration.distributor) {
      summary.append(element('p', 'Distributor product. Results use primary registration ' + registration.primary + '. Check the directions on the bottle you have.'))
    }
    if (!matches.length) {
      summary.append(element('p', 'A product may have other label claims or appear on a newer EPA list. Verify its label and the live EPA list before deciding whether to use it.'))
    }
    const sourceLinks = element('div', '', 'facility-card-actions')
    const add = element('button', 'Add to facility report', 'button primary')
    add.type = 'button'
    add.setAttribute('aria-haspopup', 'dialog')
    add.addEventListener('click', () => facilityReport.open(registration, productName || '', add))
    sourceLinks.append(add, link('Primary registration label records ↗', labelUrl(registration.primary)))
    summary.append(sourceLinks)
    lookupResults.append(summary, listCoverage(lists, matches, checked))
    if (matches.length) lookupResults.append(pathogenTiles(claims))
  })

  let browseLimit = browsePageSize
  function browse() {
    const list = lists.find(entry => entry.id === listSelect.value)
    const query = normalizeDashes(listFilter.value.trim()).toLowerCase()
    const exact = normalizeRegistration(query)
    const products = list.products.filter(product => {
      if (healthcareFilter.checked && !includesHealthcare(product.sites)) return false
      if (exact) return product.registration === exact.primary
      const searchText = [product.registration, product.name, product.ingredient, product.company].join(' ').toLowerCase()
      return !query || searchText.includes(query)
    })
    const count = Math.min(products.length, browseLimit)
    byId('list-description').textContent = listNotes[list.id] + (list.updated ? ' EPA page updated ' + list.updated + '.' : '')
    byId('list-source').href = list.source
    browseResults.replaceChildren(...products.slice(0, count).map(product => {
      const card = productCard(product, list)
      const open = element('button', 'Open product lookup', 'button')
      open.type = 'button'
      // Keep the bottle's distributor suffix when following an exact search.
      open.dataset.openRegistration = exact?.full ?? product.registration
      open.addEventListener('click', () => openLookup(open.dataset.openRegistration))
      card.append(open)
      return card
    }))
    browseStatus.textContent = products.length ? 'Showing ' + count + ' of ' + products.length + ' EPA table entries.' : 'No entries match these filters.'
    showMore.hidden = count >= products.length
  }
  function resetBrowse() {
    browseLimit = browsePageSize
    browse()
  }
  listSelect.addEventListener('change', resetBrowse)
  healthcareFilter.addEventListener('change', resetBrowse)
  listFilter.addEventListener('input', resetBrowse)
  showMore.addEventListener('click', () => {
    const next = browseLimit
    browseLimit += browsePageSize
    browse()
    const firstNewCard = browseResults.children[next]
    if (firstNewCard) {
      firstNewCard.tabIndex = -1
      firstNewCard.focus()
    }
  })

  const views = Array.from(document.querySelectorAll('.disinfectant-views button'))
  function showView(id) {
    for (const view of views) {
      const section = view.getAttribute('aria-controls')
      const active = section === id
      view.setAttribute('aria-pressed', String(active))
      byId(section).hidden = !active
    }
    if (id === 'browse-view' && lists.length) browse()
    if (id === 'facility-report-view') facilityReport.render()
  }
  views.forEach(button => button.addEventListener('click', () => showView(button.getAttribute('aria-controls'))))

  if (!lists.length) {
    lookupStatus.textContent = 'The EPA table snapshot could not load. Use the live EPA directory below.'
    form.querySelector('button[type="submit"]').disabled = true
    document.querySelector('[aria-controls="browse-view"]').disabled = true
    byId('scan-toggle').disabled = true
    return
  }
  setupPhotoScan(byId, registrationInput, clearLookup, primary => byRegistration.has(primary))
}

let ocrLibrary
function loadOcrLibrary() {
  if (!ocrLibrary) {
    ocrLibrary = new Promise((resolve, reject) => {
      const script = element('script')
      script.src = './vendor/ocr/tesseract.min.js'
      function retry(error) {
        script.remove()
        ocrLibrary = null
        reject(new Error(error))
      }
      script.onload = () => {
        if (window.Tesseract) resolve(window.Tesseract)
        else retry('The scanner could not start. Try again or type the registration number.')
      }
      script.onerror = () => retry('The scanner files could not load. Try again or type the registration number.')
      document.head.append(script)
    })
  }
  return ocrLibrary
}

async function photoCanvas(file) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('This browser could not open the photo. Take a new photo or choose a JPG or PNG.'))
      image.src = url
    })
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = element('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { alpha: false })
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

function setupPhotoScan(byId, registrationInput, clearLookup, isListed) {
  const toggle = byId('scan-toggle')
  const panel = byId('photo-scan')
  const status = byId('scan-status')
  const candidates = byId('scan-options')
  const photoInputs = [byId('label-camera'), byId('label-file')]
  const progress = byId('scan-progress')
  const preview = byId('scan-preview')
  const supported = ['http:', 'https:'].includes(location.protocol) && 'Worker' in window && 'WebAssembly' in window

  function showPanel(show) {
    panel.hidden = !show
    toggle.setAttribute('aria-expanded', String(show))
  }

  toggle.addEventListener('click', () => {
    showPanel(panel.hidden)
    if (!supported) {
      photoInputs.forEach(input => { input.disabled = true })
      status.textContent = 'Photo scanning needs the hosted page or a local web server in a browser that supports it. You can enter the number above.'
    }
  })
  byId('scan-manual').addEventListener('click', () => {
    showPanel(false)
    registrationInput.focus()
  })

  function showCandidates(numbers, exact) {
    status.textContent = exact ? 'Check that the number matches the bottle, then tap Look up.' :
      'Possible match found. Check that it is the number next to EPA Reg. No. before you look it up.'
    for (const number of numbers) {
      const button = element('button', 'Look up ' + number, 'button primary')
      button.type = 'button'
      button.addEventListener('click', () => {
        clearLookup()
        registrationInput.value = number
        showPanel(false)
        registrationInput.form.requestSubmit()
        byId('lookup-results').scrollIntoView({ block: 'start' })
      })
      candidates.append(button)
    }
  }

  async function readPhoto(file) {
    if (!file) return
    clearLookup()
    registrationInput.value = ''
    candidates.replaceChildren()
    preview.hidden = true
    preview.removeAttribute('src')
    if (file.size > 25 * 1024 * 1024 || (file.type && !file.type.startsWith('image/'))) {
      status.textContent = 'Choose an image under 25 MB or type the registration number.'
      return
    }
    photoInputs.forEach(input => { input.disabled = true })
    status.textContent = 'Photo received. Opening the image…'
    progress.hidden = false
    progress.removeAttribute('value')
    let worker
    let stopped = false
    let timeoutId
    let fail
    try {
      const deadline = new Promise((resolve, reject) => {
        fail = reject
        timeoutId = setTimeout(() => reject(new Error('The scan timed out. Try a closer photo or type the registration number.')), 55000)
      })
      async function recognize() {
        const canvas = await photoCanvas(file)
        if (stopped) return
        preview.src = canvas.toDataURL('image/jpeg', .7)
        preview.hidden = false
        status.textContent = 'Starting the scanner. The first scan can take a moment…'
        const engine = await loadOcrLibrary()
        if (stopped) return
        const engineFiles = new URL('./vendor/ocr/', location.href)
        const activeWorker = await engine.createWorker('eng', engine.OEM.LSTM_ONLY, {
          workerPath: new URL('worker.min.js', engineFiles).href,
          workerBlobURL: false,
          corePath: new URL('tesseract-core-lstm.wasm.js', engineFiles).href,
          langPath: engineFiles.href.replace(/\/$/, ''),
          cacheMethod: 'none',
          errorHandler: () => fail(new Error('The scanner could not read this photo. Try another photo or type the registration number.')),
          logger: message => {
            if (!stopped && message.status === 'recognizing text') {
              status.textContent = 'Reading the label on this device…'
              progress.value = message.progress
            }
          },
        })
        if (stopped) {
          await activeWorker.terminate()
          return
        }
        worker = activeWorker
        await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.SPARSE_TEXT })
        const first = (await worker.recognize(canvas)).data.text
        if (stopped) return
        const firstMatches = scanRegistrationNumbers(first)
        if (firstMatches.length) return { numbers: firstMatches, exact: true }

        status.textContent = 'Checking the fine print again…'
        progress.removeAttribute('value')
        const contrast = element('canvas')
        contrast.width = canvas.width
        contrast.height = canvas.height
        const context = contrast.getContext('2d')
        context.filter = 'grayscale(1) contrast(1.5)'
        context.drawImage(canvas, 0, 0)
        await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.SINGLE_BLOCK })
        const second = (await worker.recognize(contrast)).data.text
        const secondMatches = scanRegistrationNumbers(second)
        return secondMatches.length ? { numbers: secondMatches, exact: true } :
          { numbers: knownScanNumbers(first + '\n' + second, isListed), exact: false }
      }
      const result = await Promise.race([recognize(), deadline])
      if (result?.numbers.length) {
        showCandidates(result.numbers, result.exact)
      } else {
        status.textContent = 'Could not find the EPA Reg. No. Retake a close-up of the number or tap Type number.'
      }
    } catch (error) {
      status.textContent = error instanceof Error ? error.message :
        'The scan could not finish. Try another photo or type the registration number.'
    } finally {
      stopped = true
      clearTimeout(timeoutId)
      progress.hidden = true
      photoInputs.forEach(input => { input.disabled = false })
      if (worker) void worker.terminate().catch(() => {})
    }
  }

  photoInputs.forEach(input => {
    input.addEventListener('cancel', () => {
      if (!candidates.childElementCount) {
        status.textContent = 'Choose a photo to scan or tap Type number.'
      }
    })
    input.addEventListener('change', () => {
      const [file] = input.files
      input.value = ''
      void readPhoto(file)
    })
  })
}

document.addEventListener('DOMContentLoaded', startDisinfectantLookup)
