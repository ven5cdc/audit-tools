(() => {
  'use strict'

  const databaseName = `marker-audit-photos:${new URL('.', location.href).pathname}`
  const storeName = 'images'
  const phases = { before: 'Before cleaning', after: 'After cleaning' }
  const html = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])

  async function transaction(mode, action) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(storeName)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode)
        const finish = action(tx.objectStore(storeName))
        tx.oncomplete = () => resolve(finish?.())
        tx.onabort = () => reject(tx.error ?? Error('Photo transaction aborted'))
      })
    } finally {
      db.close()
    }
  }

  function load(keys) {
    if (!keys.length) return Promise.resolve(new Map())
    return transaction('readonly', store => {
      const requests = keys.map(key => [key, store.get(key)])
      return () => new Map(requests.map(([key, request]) => [key, request.result]))
    })
  }

  function storePhotos(photos) {
    return transaction('readwrite', store => {
      for (const [key, blob] of photos) store.put(blob, key)
    })
  }

  function deletePhotos(keys) {
    return transaction('readwrite', store => {
      for (const key of keys) store.delete(key)
    })
  }

  async function resize(file) {
    const objectUrl = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = objectUrl
      await image.decode()
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return await new Promise((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Could not encode photo')), 'image/jpeg', 0.85)
      })
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }

  function dataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
  }

  function photoDialog(title, trigger, className) {
    const dialog = document.createElement('dialog')
    dialog.className = `marker-photo-dialog ${className}`
    dialog.setAttribute('aria-label', title)
    dialog.addEventListener('close', () => {
      dialog.remove()
      const target = document.getElementById(trigger.id) ?? document.querySelector('main')
      target?.focus({ preventScroll: true })
    })
    document.body.append(dialog)
    return dialog
  }

  async function edit({ title, location, description, slots, read, save, trigger }) {
    const dialog = photoDialog(title, trigger, 'marker-photo-editor')
    const context = location ? [location.facility.trim(), location.room.trim()].filter(Boolean).join(' · ') : ''
    const heading = `<h2${location ? ' tabindex="-1" autofocus' : ''}>${html(title)}</h2>`
    dialog.innerHTML = `${location ? `<header class="photo-editor-heading">${heading}
      <p class="photo-editor-area"><span>Ward or area</span><strong>${html(location.area.trim() || 'Choose in Mark surfaces')}</strong></p>
      ${context ? `<p class="photo-editor-context">${html(context)}</p>` : ''}
    </header>` : heading}
      <p>${html(description)}</p><p>Frame just the marked surface and use the same angle for both photos.</p>
      <div class="marker-photo-slots">${slots.map(({ id, label }) => `<section class="photo-slot">
        <h3>${html(label)}</h3><div class="photo-frame" data-preview="${id}">Loading photo…</div>
        <div class="photo-controls">
          <button type="button" class="button secondary" data-capture="${id}" aria-label="Take photo for ${html(label)}" disabled>Take photo</button>
          <button type="button" class="button secondary" data-upload="${id}" aria-label="Choose image for ${html(label)}" disabled>Choose image</button>
          <button type="button" class="button secondary" data-remove-photo="${id}" aria-label="Remove photo for ${html(label)}" hidden>Remove</button>
        </div>
      </section>`).join('')}</div>
      <input type="file" accept="image/*" capture="environment" aria-label="Camera image" hidden>
      <input type="file" accept="image/*" aria-label="Saved image" hidden>
      <p class="photo-status" role="status"></p>
      <div class="dialog-actions"><button type="button" class="button primary" data-photo-close${location ? '' : ' autofocus'}>Done</button></div>`
    const [camera, fileInput] = dialog.querySelectorAll('input[type=file]')
    const status = dialog.querySelector('.photo-status')
    const urls = new Map()
    let working = true
    let slotId

    function showPhoto(slot, blob) {
      const frame = dialog.querySelector(`[data-preview="${slot.id}"]`)
      if (urls.has(slot.id)) URL.revokeObjectURL(urls.get(slot.id))
      urls.delete(slot.id)
      if (blob) {
        const src = URL.createObjectURL(blob)
        urls.set(slot.id, src)
        frame.innerHTML = `<img src="${src}" alt="${html(slot.label)}">`
      } else frame.textContent = 'No photo added'
      dialog.querySelector(`[data-remove-photo="${slot.id}"]`).hidden = !blob
    }

    function setWorking(value) {
      working = value
      for (const button of dialog.querySelectorAll('button')) button.disabled = value
    }

    async function update(id, file) {
      if (working || !dialog.open) return
      const slot = slots.find(item => item.id === id)
      if (!slot) return
      setWorking(true)
      try {
        const blob = file ? await resize(file) : null
        if (!await save(slot, blob)) {
          status.textContent = 'Could not save this photo. Check browser storage and try again.'
          return
        }
        showPhoto(slot, blob)
        status.textContent = blob ? 'Photo added.' : 'Photo removed.'
      } catch {
        status.textContent = 'Could not open that image. Try a JPEG or PNG photo.'
      } finally {
        setWorking(false)
      }
    }

    dialog.addEventListener('click', event => {
      const button = event.target.closest('button')
      if (!button || button.disabled) return
      if (Object.hasOwn(button.dataset, 'photoClose')) dialog.close()
      else if (button.dataset.removePhoto) void update(button.dataset.removePhoto, null)
      else if (button.dataset.capture || button.dataset.upload) {
        slotId = button.dataset.capture ?? button.dataset.upload
        const picker = button.dataset.capture ? camera : fileInput
        picker.value = ''
        picker.click()
      }
    })
    for (const picker of [camera, fileInput]) picker.addEventListener('change', () => {
      const [file] = picker.files
      if (file) void update(slotId, file)
    })
    dialog.addEventListener('cancel', event => {
      if (working) event.preventDefault()
    })
    dialog.addEventListener('close', () => {
      for (const url of urls.values()) URL.revokeObjectURL(url)
    })
    dialog.showModal()
    try {
      const initial = await read()
      for (const slot of slots) showPhoto(slot, initial.get(slot.id))
      setWorking(false)
    } catch {
      for (const frame of dialog.querySelectorAll('.photo-frame')) frame.textContent = 'Photo unavailable'
      dialog.querySelector('[data-photo-close]').disabled = false
      working = false
      status.textContent = 'Could not load the saved photos in this browser.'
    }
  }

  const reportStyles = `
    :root{font-family:system-ui,sans-serif;color:#192c26;background:#fff}
    *,*::before,*::after{box-sizing:border-box}body{margin:0;padding:32px}
    main{max-width:1120px;margin:auto}h1,h2,h3,p{margin:0}
    h1{font-size:34px;letter-spacing:-.035em}h2{font-size:22px}
    .photo-report-meta{margin-top:6px;color:#52655d;line-height:1.45}
    .photo-report-stats{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}
    .photo-report-stats div{padding:10px 15px;border:1px solid #cadbd0;border-radius:8px}
    .photo-report-stats span{display:block;font-size:12px;color:#52655d}
    .photo-report-stats strong{font-size:23px;color:#215d4a}
    .photo-report-pair{break-inside:avoid;margin:10px 0 16px;padding:12px;border:1px solid #cadbd0;border-radius:9px}
    .photo-report-top{display:flex;justify-content:space-between;align-items:start;gap:12px;margin-bottom:8px}
    .photo-report-top p{font-size:13px;color:#52655d;margin-top:2px}
    .photo-report-outcome{font-weight:700;font-size:13px}
    .photo-report-images{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    figure{display:grid;grid-template-rows:auto 1fr;margin:0;min-width:0}figcaption{font-weight:700;font-size:13px;margin:0 0 4px}
    .photo-report-images img{display:block;width:100%;height:250px;object-fit:contain;background:#131915;border-radius:5px}
    .photo-report-missing{display:grid;place-items:center;min-height:110px;border:1px dashed #bdccc3;color:#52655d}
    @media print{body{padding:0}.photo-report-images img{height:190px}}
    @media screen and (max-width:500px){body{padding:14px}.photo-report-images img{height:155px}}
  `

  function reportMarkup({ title, details, metrics, items }, sources) {
    return `<h1>${html(title)}</h1><p class="photo-report-meta">${details.map(html).join('<br>')}</p>
      <div class="photo-report-stats">${metrics.map(([label, value]) => `<div><span>${html(label)}</span><strong>${html(value)}</strong></div>`).join('')}</div>
      <h2>Photo evidence</h2>${items.map(item => `<article class="photo-report-pair">
        <header class="photo-report-top"><div><h3>${html(item.surface)}</h3><p>${html(item.location)}</p>
          <p>Placed ${html(item.placedOn)}${item.assessedOn ? ` · Assessed ${html(item.assessedOn)}` : ''}</p></div>
          <span class="photo-report-outcome">${html(item.outcome)}</span></header>
        <div class="photo-report-images">${Object.entries(phases).map(([phase, label]) => {
          const src = sources.get(item.photos[phase])
          return `<figure><figcaption>${label}</figcaption>
            ${src ? `<img src="${html(src)}" alt="${html(`${item.surface}, ${label.toLowerCase()}`)}">` : '<div class="photo-report-missing">Photo unavailable</div>'}
          </figure>`
        }).join('')}</div></article>`).join('')}`
  }

  async function openReport({ title, details, metrics, items, read, filename, trigger }) {
    const dialog = photoDialog('Photo report', trigger, 'marker-photo-report')
    dialog.innerHTML = `<div class="photo-report-content"><p role="status">Loading saved photos…</p></div>
      <p class="photo-status" role="status"></p>
      <div class="dialog-actions">
        <button type="button" class="button secondary" data-report-close autofocus>Done</button>
        <button type="button" class="button secondary" data-report-print disabled>Print / Save PDF</button>
        <button type="button" class="button primary" data-report-download disabled>Download HTML</button>
      </div>`
    const urls = new Map()
    const content = dialog.querySelector('.photo-report-content')
    const status = dialog.querySelector('.photo-status')
    const print = dialog.querySelector('[data-report-print]')
    const download = dialog.querySelector('[data-report-download]')
    const values = { title, details, metrics, items }
    dialog.querySelector('[data-report-close]').addEventListener('click', () => dialog.close())
    dialog.addEventListener('close', () => {
      for (const url of urls.values()) URL.revokeObjectURL(url)
    })
    dialog.showModal()
    try {
      const keys = [...new Set(items.flatMap(item => Object.values(item.photos)))]
      const photos = await read(keys)
      if (!dialog.open) return
      for (const [key, blob] of photos) if (blob) urls.set(key, URL.createObjectURL(blob))
      if (!urls.size) {
        content.textContent = 'The saved photos are unavailable in this browser.'
        return
      }
      content.innerHTML = reportMarkup(values, urls)
      await Promise.allSettled([...content.querySelectorAll('img')].map(image => image.decode()))
      if (!dialog.open) return
      if (urls.size < keys.length) status.textContent = 'Some saved photos are unavailable in this browser.'
      print.disabled = false
      download.disabled = false
      print.addEventListener('click', () => window.print())
      download.addEventListener('click', async () => {
        download.disabled = true
        try {
          const sources = new Map(await Promise.all([...photos].filter(([, blob]) => blob)
            .map(async ([key, blob]) => [key, await dataUrl(blob)])))
          const standalone = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
            <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
            <title>${html(title)}</title><style>${reportStyles}</style><body><main>${reportMarkup(values, sources)}</main></body></html>`
          const url = URL.createObjectURL(new Blob([standalone], { type: 'text/html' }))
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = filename
          document.body.append(anchor)
          anchor.click()
          anchor.remove()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
          status.textContent = 'Photo report downloaded.'
        } catch {
          status.textContent = 'Could not download the photo report. Try again.'
        } finally {
          download.disabled = false
        }
      })
    } catch {
      content.textContent = 'Could not load the saved photos in this browser.'
    }
  }

  globalThis.MarkerPhotos = { load, storePhotos, deletePhotos, edit, openReport }
})()
