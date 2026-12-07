(() => {
  'use strict'

  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const prolog = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

  function escapeXml(value) {
    return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  }

  function row(index, values, style = 0, percentColumn = -1) {
    const cells = values.map((value, column) => {
      const ref = String.fromCharCode(65 + column) + index
      if (value === null) return ''
      if (typeof value === 'number') {
        return `<c r="${ref}" s="${column === percentColumn ? 3 : 0}"><v>${value}</v></c>`
      }
      return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
    })
    return `<row r="${index}">${cells.join('')}</row>`
  }

  const styles = `
    <styleSheet xmlns="${spreadsheet}">
      <numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts>
      <fonts count="3">
        <font><sz val="11"/><name val="Calibri"/></font>
        <font><b/><sz val="16"/><color rgb="FF493099"/><name val="Calibri"/></font>
        <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
      </fonts>
      <fills count="3">
        <fill><patternFill patternType="none"/></fill>
        <fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF5C43BE"/><bgColor indexed="64"/></patternFill></fill>
      </fills>
      <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="4">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
        <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
        <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
        <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
      </cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`

  async function table({ notes, headers, rows, widths, percentColumn }) {
    const zip = new JSZip()
    const add = (path, xml) => zip.file(path, prolog + xml.trim())
    add('[Content_Types].xml', `
      <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Default Extension="xml" ContentType="application/xml"/>
        <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
        <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
        <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
      </Types>`)
    const relationships = list =>
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([type, target], index) =>
        `<Relationship Id="rId${index + 1}" Type="${office}/${type}" Target="${target}"/>`).join('')}</Relationships>`
    add('_rels/.rels', relationships([['officeDocument', 'xl/workbook.xml']]))
    add('xl/_rels/workbook.xml.rels', relationships([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']]))
    add('xl/workbook.xml', `<workbook xmlns="${spreadsheet}" xmlns:r="${office}"><sheets><sheet name="Audit report" sheetId="1" r:id="rId1"/></sheets></workbook>`)
    add('xl/styles.xml', styles)

    const headerRow = notes.length + 1
    const header = notes.map((note, index) => row(index + 1, [note], index === 0 ? 1 : 0))
    header.push(row(headerRow, headers, 2))
    const body = rows.map((values, index) => row(index + headerRow + 1, values, 0, percentColumn))
    add('xl/worksheets/sheet1.xml', `
      <worksheet xmlns="${spreadsheet}">
        <sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
        <cols>
          ${widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')}
        </cols>
        <sheetData>${header.join('')}${body.join('')}</sheetData>
        <autoFilter ref="A${headerRow}:${String.fromCharCode(64 + headers.length)}${headerRow + body.length}"/>
      </worksheet>`)
    return zip.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE' })
  }

  function workbook(rows, filters, minimum, demo) {
    const { dimensions, metrics } = RoundsModel
    return table({
      notes: [
        `Rounds Audit | ${metrics[filters.metric]}${demo ? ' | EXAMPLE DATA' : ''}`,
        `Facility: ${filters.facilityLabel || 'All facilities'}  |  Ward or area: ${filters.locationLabel || 'All wards and areas'}`,
        `Minimum: ${minimum} people with assessed opportunities at one location in a round per group.`,
        'People shown is the largest verified headcount from one location in a round. Rate = successful actions ÷ assessed opportunities.',
        ['moment', 'precaution'].includes(filters.group)
          ? 'An opportunity can appear in multiple rows. Do not sum those rows.'
          : 'Use these results for group-level quality improvement.',
        `Dates: ${filters.from || 'Any start'} to ${filters.to || 'Any end'}`,
      ],
      headers: [dimensions[filters.group], 'People (minimum)', 'Assessed opportunities', filters.metric === 'hygiene' ? 'Performed' : 'Met', 'Rate', 'Status'],
      rows: rows.map(entry => entry.hidden
        ? [entry.name, null, null, null, null, entry.status]
        : [entry.name, entry.people, entry.total, entry.met, entry.rate, 'Reportable']),
      widths: [43, 20, 24, 14, 14, 20],
      percentColumn: 4,
    })
  }

  globalThis.RoundsWorkbook = { workbook, table }
})()
