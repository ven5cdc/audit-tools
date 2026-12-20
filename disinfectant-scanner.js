'use strict'

const DisinfectantScanner = (() => {
  function connect({ byId, registrationInput, clearLookup, openLookup, checked, findProduct }) {
    const reader = DisinfectantReader
    const dialog = byId('photo-scan')
    const ui = name => byId('scan-' + name)
    const video = ui('video')
    const position = ui('position')
    const zoom = ui('zoom')
    const status = ui('status')
    const quality = ui('quality')
    const capture = ui('capture')
    const preview = ui('preview')
    const confirm = ui('verified')
    const accept = ui('accept')
    const hasCamera = Boolean(navigator.mediaDevices?.getUserMedia)
    let stream, monitor, request, source, selected, drag
    let centerX, centerY, scale
    let liveUnavailable = !hasCamera

    function stopVideo() {
      clearInterval(monitor)
      stream?.getTracks().forEach(track => track.stop())
      stream = null
      video.srcObject = null
    }

    function reset(keepPhoto = false) {
      request?.abort()
      request = new AbortController()
      stopVideo()
      drag = null
      selected = null
      if (!keepPhoto) source = null
      confirm.checked = false
      accept.disabled = true
      preview.replaceChildren()
      preview.hidden = true
      for (const key of ['options', 'progress', 'frame', 'reframe', 'scale', 'position', 'capture']) ui(key).hidden = true
      for (const key of ['number', 'product', 'source', 'quality', 'status']) ui(key).textContent = ''
      ui('example').hidden = false
      ui('hint').hidden = false
      ui('start').hidden = liveUnavailable
      ui('native').hidden = !liveUnavailable
      ui('start').classList.add('primary')
      ui('start').textContent = 'Open camera'
      video.hidden = true
      capture.disabled = false
      ui('title').textContent = 'Scan a label'
      dialog.scrollTop = 0
      return request.signal
    }

    function close() {
      reset()
      position.width = position.width
      dialog.close()
    }

    ui('toggle').addEventListener('click', () => {
      liveUnavailable = !hasCamera
      reset()
      dialog.showModal()
    })
    ui('close').addEventListener('click', close)
    dialog.addEventListener('cancel', event => {
      event.preventDefault()
      close()
    })
    ui('manual').addEventListener('click', () => {
      close()
      registrationInput.focus()
    })
    confirm.addEventListener('change', () => { accept.disabled = !confirm.checked || !selected })
    accept.addEventListener('click', () => {
      if (!dialog.open || !confirm.checked || !selected || !findProduct(selected.primary)) return
      const number = selected.full
      close()
      openLookup(number)
    })

    function showPhoto(canvas) {
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', 'Registration line to compare with your bottle')
      preview.replaceChildren(canvas)
      preview.hidden = false
    }

    function startFresh() {
      clearLookup()
      registrationInput.value = ''
    }

    async function recognize(line) {
      const signal = reset(true)
      startFresh()
      ui('hint').hidden = true
      ui('example').hidden = true
      ui('title').textContent = 'Reading the label'
      ui('start').classList.remove('primary')
      ui('start').textContent = 'Retake'
      ui('progress').hidden = false
      ui('reframe').hidden = !source
      showPhoto(line)
      quality.textContent = reader.quality(line)
      status.textContent = 'Starting the on-device reader…'
      try {
        const result = await reader.scan(line, findProduct, signal, message => {
          if (!signal.aborted) status.textContent = message
        })
        if (signal.aborted) return
        if (result.line) showPhoto(result.line)
        if (!result.registration) {
          ui('title').textContent = 'Check the photo'
          status.textContent = result.message
          return
        }
        selected = result.registration
        ui('title').textContent = 'Check the number'
        status.textContent = ''
        ui('number').textContent = selected.full
        ui('product').textContent = 'Primary listing · ' + result.product
        ui('source').textContent = 'Found ' + selected.primary + ' in the EPA lists saved ' + checked + '.' +
          (selected.distributor ? ' The distributor suffix is not verified by these lists.' : '')
        ui('options').hidden = false
      } catch (error) {
        if (!signal.aborted) {
          ui('title').textContent = 'Try again'
          status.textContent = error.message || 'Unable to read this photo. Type the number or retake the photo.'
        }
      } finally {
        if (!signal.aborted) ui('progress').hidden = true
      }
    }

    async function readPhoto(file) {
      if (!file) return
      const signal = reset()
      startFresh()
      status.textContent = 'Opening photo…'
      ui('progress').hidden = false
      try {
        const photo = await reader.decode(file)
        if (signal.aborted) return
        source = photo
        await recognize(photo)
      } catch (error) {
        if (signal.aborted) return
        ui('progress').hidden = true
        status.textContent = error.message
      }
    }

    for (const field of [byId('label-camera'), byId('label-file')]) {
      field.addEventListener('change', () => {
        const [file] = field.files
        field.value = ''
        void readPhoto(file)
      })
    }

    // Map the actual on-screen guide into the original image, including object-fit cropping.
    function framedArea() {
      const frame = ui('frame').getBoundingClientRect()
      const guide = dialog.querySelector('.scan-guide').getBoundingClientRect()
      const width = source?.width ?? video.videoWidth
      const height = source?.height ?? video.videoHeight
      const fit = source ? scale * frame.width / position.width : Math.max(frame.width / width, frame.height / height)
      const x = (source ? centerX : width / 2) + (guide.left - frame.left - frame.width / 2) / fit
      const y = (source ? centerY : height / 2) + (guide.top - frame.top - frame.height / 2) / fit
      return [x, y, guide.width / fit, guide.height / fit]
    }

    function refreshQuality() {
      if (!video.videoWidth || !stream || video.readyState < 2) return
      capture.disabled = false
      const sample = reader.region(video, ...framedArea(), 440)
      quality.textContent = reader.quality(sample) || 'Keep the number inside the guide. Hold steady.'
    }

    function interrupt() {
      if (!dialog.open || video.hidden) return
      reset()
      status.textContent = 'Camera stopped. Open it again or choose a photo.'
    }
    window.addEventListener('pagehide', () => { if (dialog.open) close() })
    document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt() })

    ui('start').addEventListener('click', async () => {
      const signal = reset()
      startFresh()
      ui('start').hidden = true
      video.hidden = false
      ui('frame').hidden = false
      ui('example').hidden = true
      status.textContent = 'Waiting for camera access…'
      try {
        const input = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
        if (signal.aborted || document.hidden || !dialog.open) {
          input.getTracks().forEach(track => track.stop())
          if (!signal.aborted) interrupt()
          return
        }
        stream = input
        const track = input.getVideoTracks()[0]
        track.addEventListener('ended', () => { if (stream === input) interrupt() }, { once: true })
        video.srcObject = input
        await video.play()
        if (signal.aborted) return
        try {
          if (track.getCapabilities?.().focusMode?.includes('continuous')) {
            await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] })
          }
        } catch { /* Retain the device's default autofocus. */ }
        if (signal.aborted) return
        status.textContent = ''
        capture.hidden = false
        capture.disabled = true
        monitor = setInterval(refreshQuality, 550)
        refreshQuality()
      } catch (error) {
        if (signal.aborted) return
        liveUnavailable = true
        reset()
        status.textContent = error.name === 'NotAllowedError'
          ? 'Camera access was blocked. Use Take photo, choose an image or allow camera access in your browser.'
          : 'Live preview unavailable. Use Take photo or choose an image.'
      }
    })

    function drawPosition() {
      if (!source || position.hidden) return
      scale = Math.min(position.width / source.width, position.height / source.height) * Number(zoom.value)
      centerX = Math.min(source.width, Math.max(0, centerX))
      centerY = Math.min(source.height, Math.max(0, centerY))
      const g = position.getContext('2d')
      g.fillStyle = '#161629'
      g.fillRect(0, 0, position.width, position.height)
      g.drawImage(source, position.width / 2 - centerX * scale, position.height / 2 - centerY * scale,
        source.width * scale, source.height * scale)
    }

    ui('reframe').addEventListener('click', () => {
      if (!source) return
      reset(true)
      ui('title').textContent = 'Frame the number'
      ui('example').hidden = true
      ui('frame').hidden = false
      ui('scale').hidden = false
      ui('start').classList.remove('primary')
      position.hidden = false
      capture.hidden = false
      status.textContent = 'Tap the number to center it. Zoom in and drag to line it up.'
      centerX = source.width / 2
      centerY = source.height / 2
      zoom.value = '1'
      drawPosition()
      position.focus({ preventScroll: true })
    })
    zoom.addEventListener('input', drawPosition)
    position.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary) return
      position.setPointerCapture(event.pointerId)
      drag = { x: event.clientX, y: event.clientY, centerX, centerY, id: event.pointerId }
    })
    function move(event) {
      if (!drag || drag.id !== event.pointerId) return
      const rect = position.getBoundingClientRect()
      const ratio = position.width / rect.width / scale
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      const tap = event.type === 'pointerup' && Math.hypot(dx, dy) < 5
      centerX = drag.centerX + (tap ? event.clientX - rect.left - rect.width / 2 : -dx) * ratio
      centerY = drag.centerY + (tap ? event.clientY - rect.top - rect.height / 2 : -dy) * ratio
      drawPosition()
    }
    position.addEventListener('pointermove', move)
    position.addEventListener('pointerup', move)
    position.addEventListener('lostpointercapture', () => { drag = null })
    position.addEventListener('keydown', event => {
      const step = event.shiftKey ? 4 : 30
      const shifts = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
      if (!Object.hasOwn(shifts, event.key)) return
      event.preventDefault()
      centerX += shifts[event.key][0] / scale
      centerY += shifts[event.key][1] / scale
      drawPosition()
    })
    capture.addEventListener('click', () => {
      if (!source && !video.videoWidth) return
      const box = framedArea()
      if (!source) source = reader.region(video, 0, 0, video.videoWidth, video.videoHeight, Math.max(video.videoWidth, video.videoHeight))
      void recognize(reader.region(source, ...box))
    })
  }

  return { connect }
})()
