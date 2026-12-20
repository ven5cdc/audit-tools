'use strict'

// All image processing, OCR and list checks run in this browser.
const DisinfectantReader = (() => {
  let library
  function load() {
    if (!library) {
      library = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = './vendor/ocr/tesseract.min.js'
        script.onerror = () => {
          script.remove()
          library = null
          reject(new Error('Scanner files unavailable. Reconnect or type the number.'))
        }
        script.onload = () => window.Tesseract ? resolve(window.Tesseract) : script.onerror()
        document.head.append(script)
      })
    }
    return library
  }

  function surface(width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width))
    canvas.height = Math.max(1, Math.round(height))
    return canvas
  }

  function region(source, x, y, width, height, limit = 2800) {
    const scale = Math.min(1, limit / Math.max(width, height))
    const canvas = surface(width * scale, height * scale)
    const g = canvas.getContext('2d', { alpha: false })
    g.fillStyle = 'white'
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height)
    return canvas
  }

  async function decode(file) {
    if (!file.size || file.size > 25 * 1024 * 1024 || (file.type && !file.type.startsWith('image/'))) {
      throw new Error('Choose an image under 25 MB or type the registration number.')
    }
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return region(image, 0, 0, image.naturalWidth, image.naturalHeight)
    } catch {
      throw new Error('Could not open that photo. Try a JPEG or PNG, or type the number.')
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  // Values are advisory. Glossy white labels can also have many bright pixels.
  function quality(canvas) {
    const sample = region(canvas, 0, 0, canvas.width, canvas.height, 440)
    const { width, height } = sample
    const data = sample.getContext('2d').getImageData(0, 0, width, height).data
    let white = 0, dark = 0, edges = 0, sharp = 0
    const strips = new Uint32Array(10)
    for (let i = 0; i < data.length; i += 4) {
      const light = (data[i] + 2 * data[i + 1] + data[i + 2]) / 4
      if (light < 55) dark++
      if (light > 249) {
        white++
        strips[Math.floor(((i / 4) % width) * 10 / width)]++
      }
      if (i >= 4 && (i / 4) % width) {
        const diff = Math.abs(light - (data[i - 4] + 2 * data[i - 3] + data[i - 2]) / 4)
        if (diff > 12) edges++
        if (diff > 40) sharp++
      }
    }
    const pixels = width * height
    if (dark > pixels * .85) return 'Too dark. Move into even light.'
    if (white > pixels * .96 || (white > pixels * .08 && white < pixels * .7 && Math.max(...strips) > pixels * .085)) {
      return 'Possible glare. Tilt the bottle away from the light.'
    }
    if (edges < pixels * .01 || sharp < pixels * .002) return 'Text may be blurry. Hold steady and let the camera focus.'
    if (canvas.width < 140) return 'Small print. Move closer for a clearer photo.'
    return ''
  }

  // No bare digit matching. Lot numbers, phone numbers and EPA Est. No. are common on labels.
  function numbers(text) {
    const clean = normalizeDashes(text.normalize('NFKC')).replace(/[ \t]*-[ \t]*/g, '-')
    const pattern = /\bE\.?\s*P\.?\s*A\.?\s*REG(?:ISTRATION)?[.,]?\s*(?:NO[.,]?|NUMBER|#)?[\s:#]*(\d{1,6}-\d{1,5}(?:-\d{1,6})?)(?![\w-]|[.,/]\s*\d|\s+\d)/gi
    const values = Array.from(clean.matchAll(pattern), match => normalizeRegistration(match[1])?.full)
    return [...new Set(values.filter(Boolean))]
  }

  function decide(reads, findProduct) {
    const votes = new Map()
    for (const text of reads) {
      for (const full of numbers(text)) votes.set(full, (votes.get(full) || 0) + 1)
    }
    if (votes.size > 1) return { message: 'The readings disagree. Retake the photo or type the full number.' }
    if (!votes.size) return { message: 'No clear EPA Reg. No. found. Frame just that line or type it below.' }
    const [[full, count]] = votes
    if (count < 2) return { message: 'Only one reading found a number. Try a closer photo or type it below.' }
    const registration = normalizeRegistration(full)
    const product = findProduct(registration.primary)
    if (!product) return { message: 'No match in the saved EPA lists. Check the number and enter it manually to review other sources.' }
    return { registration, product, count }
  }

  // Widen compressed print on curved containers and vary the contrast between passes.
  function prepare(line, factor, stretch, method) {
    const scale = Math.min(factor, 1800 / (line.width * stretch), 220 / line.height)
    const width = Math.max(1, Math.round(line.width * scale * stretch))
    const height = Math.max(1, Math.round(line.height * scale))
    const canvas = surface(width + 24, height + 24)
    const g = canvas.getContext('2d')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.drawImage(line, 12, 12, width, height)
    if (method === 'plain') return canvas
    const image = g.getImageData(12, 12, width, height)
    const data = image.data
    const gray = new Uint8Array(width * height)
    const frequencies = new Uint32Array(256)
    for (let i = 0; i < gray.length; i++) {
      const p = 4 * i
      gray[i] = Math.round((data[p] + 2 * data[p + 1] + data[p + 2]) / 4)
      frequencies[gray[i]]++
    }
    const percentile = fraction => {
      let n = 0
      return frequencies.findIndex(freq => (n += freq) >= gray.length * fraction)
    }
    const low = percentile(.08), high = percentile(.83)
    const invert = frequencies.slice(0, 110).reduce((a, b) => a + b) > gray.length * .6
    for (let i = 0; i < gray.length; i++) {
      let value = (gray[i] - low) * 255 / Math.max(high - low, 1)
      if (method === 'sharp' && i >= width * 3 && i < gray.length - width * 3) {
        value += 1.2 * (4 * gray[i] - gray[i - 3] - gray[i + 3] - gray[i - width * 3] - gray[i + width * 3])
      }
      data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = invert ? 255 - value : value
    }
    g.putImageData(image, 12, 12)
    return canvas
  }


  // Find the row of strongest letter strokes, allowing for a tilted line of print.
  function align(line) {
    const sample = region(line, 0, 0, line.width, line.height, 650)
    const w = sample.width, h = sample.height
    if (w < 40 || h < 10 || w < 2 * h) return line
    const pixels = sample.getContext('2d').getImageData(0, 0, w, h).data
    const contrast = new Uint8Array(w * h)
    for (let i = 1; i < contrast.length; i++) {
      contrast[i] = Math.abs(pixels[i * 4 + 1] - pixels[i * 4 - 3])
    }
    let best = 0, angle = 0, middle = h / 2
    const band = Math.max(2, Math.round(h / 8))
    for (let offset = -16; offset <= 16; offset++) {
      const slope = offset * Math.min(.012, h / w / 18)
      const rows = new Float32Array(h)
      for (let x = 2; x < w - 2; x++) {
        const dy = Math.round((x - w / 2) * slope)
        for (let y = 1; y < h - 1; y++) {
          if (y - dy >= 0 && y - dy < h) rows[y - dy] += contrast[y * w + x]
        }
      }
      let strength = 0
      for (let y = 0; y < h; y++) {
        strength += rows[y]
        if (y >= band) strength -= rows[y - band]
        const center = y - band / 2
        const score = strength * (1 - .7 * Math.abs(center / h - .5))
        if (score > best) { best = score; middle = center; angle = slope }
      }
    }
    const output = surface(line.width, line.height)
    const g = output.getContext('2d')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, output.width, output.height)
    g.transform(1, -angle, 0, 1, 0, angle * line.width / 2 + (.5 - middle / h) * line.height)
    g.drawImage(line, 0, 0)
    return output
  }

  // Locate the printed line on an uncropped upload. Work from original pixels for later reads.
  function locate(source, scaled, blocks) {
    const lines = (blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines))
    const mark = /\bE\.?\s*P\.?\s*A\.?\s*Reg|Reg\.?\s*No\.?\s*\d/i
    const line = lines.find(l => numbers(l.text).length) || lines.find(l => mark.test(l.text))
    if (!line) return
    const sx = source.width / scaled.width, sy = source.height / scaled.height
    const b = line.bbox
    const pad = Math.max(2, Math.round((b.y1 - b.y0) * .28))
    const left = Math.max(0, b.x0 - pad)
    const top = Math.max(0, b.y0 - pad)
    const bottom = Math.min(scaled.height, b.y1 + pad)
    const right = Math.min(scaled.width, Math.max(b.x1 + pad, b.x0 + 14 * (b.y1 - b.y0)))
    return region(source, left * sx, top * sy, (right - left) * sx, (bottom - top) * sy)
  }

  async function scan(source, findProduct, signal, progress) {
    let worker, timeout, fail
    const stopped = () => signal.aborted || !timeout
    const cancel = () => fail(new Error('Scan stopped.'))
    const deadline = new Promise((resolve, reject) => {
      fail = reject
      timeout = setTimeout(() => reject(new Error('Reading took too long. Frame just the registration line and try again.')), 28000)
    })
    signal.addEventListener('abort', cancel, { once: true })
    async function read() {
      const engine = await load()
      if (stopped()) return
      const files = new URL('./vendor/ocr/', location.href)
      const active = await engine.createWorker('eng', engine.OEM.LSTM_ONLY, {
        workerPath: new URL('worker.min.js', files).href, workerBlobURL: false,
        corePath: new URL('tesseract-core-lstm.wasm.js', files).href,
        langPath: files.href.slice(0, -1), cacheMethod: 'none',
        errorHandler: () => fail(new Error('Scanner unavailable. Try again or type the number.')),
      })
      if (stopped()) return active.terminate()
      worker = active
      const reads = []
      let line = source
      if (source.width < source.height * 2.6) {
        progress('Finding the registration line…')
        const small = region(source, 0, 0, source.width, source.height, 1450)
        await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.SPARSE_TEXT })
        const { data } = await worker.recognize(small, {}, { text: true, blocks: true })
        if (stopped()) return
        reads.push(data.text)
        line = locate(source, small, data.blocks)
        if (!line) {
          progress('Checking the label with more contrast…')
          const contrast = region(small, 0, 0, small.width, small.height, 1080)
          const g = contrast.getContext('2d')
          g.filter = 'grayscale(1) contrast(1.5)'
          g.drawImage(small, 0, 0, contrast.width, contrast.height)
          await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.SINGLE_BLOCK })
          const again = (await worker.recognize(contrast, {}, { text: true, blocks: true })).data
          if (stopped()) return
          reads.push(again.text)
          line = locate(source, contrast, again.blocks)
        }
      }
      if (line) {
        await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.SINGLE_LINE })
        const strip = line === source
        const straight = strip ? align(line) : line
        // A well-framed camera image has enough pixels to read at its natural proportions.
        const variants = strip && line.width >= 320 ? [
          [line, 1, 1, 'plain'], [line, 2, 1, 'contrast'], [straight, 2, 1, 'plain'], [straight, 2, 1.2, 'sharp'],
        ] : strip ? [
          [line, 4, 2, 'contrast'], [line, 4, 1.45, 'sharp'], [line, 3, 1.8, 'sharp'],
          [straight, 4, 2, 'sharp'], [straight, 4, 1.6, 'contrast'], [straight, 3, 2, 'contrast'],
        ] : [
          [line, 4, 2, 'contrast'], [line, 3, 1.8, 'sharp'], [line, 2.5, 1.6, 'contrast'], [line, 4, 1, 'plain'],
        ]
        for (const [i, settings] of variants.entries()) {
          if (stopped()) return
          progress('Comparing readings · ' + (i + 1) + ' of ' + variants.length)
          reads.push((await worker.recognize(prepare(...settings))).data.text)
        }
      }
      return { ...decide(reads, findProduct), line }
    }
    try {
      return await Promise.race([read(), deadline])
    } finally {
      clearTimeout(timeout)
      timeout = null
      signal.removeEventListener('abort', cancel)
      if (worker) void worker.terminate().catch(() => {})
    }
  }

  return { decode, region, quality, scan, decide }
})()
