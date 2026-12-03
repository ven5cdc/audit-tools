(() => {
  'use strict'

  const { dimensions, metrics } = RoundsModel
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const prolog = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

  function escapeXml(value) {
    return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  }

  function row(index, values, style = 0) {
    const cells = values.map((value, column) => {
      const ref = 'ABCDEF'[column] + index
      if (value === null) return ''
      if (typeof value === 'number') {
        return `<c r="${ref}" s="${column === 4 ? 3 : 0}"><v>${value}</v></c>`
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

  async function workbook(rows, filters, minimum, demo) {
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

    const header = [
      row(1, [`Rounds Audit | ${metrics[filters.metric]}${demo ? ' | EXAMPLE DATA' : ''}`], 1),
      row(2, [`Facility: ${filters.facilityLabel || 'All facilities'}  |  Ward or area: ${filters.locationLabel || 'All wards and areas'}`]),
      row(3, [`Minimum: ${minimum} people with assessed opportunities at one location in a round per group.`]),
      row(4, ['People shown is the largest verified headcount from one location in a round. Rate = successful actions ÷ assessed opportunities.']),
      row(5, [['moment', 'precaution'].includes(filters.group)
        ? 'An opportunity can appear in multiple rows. Do not sum those rows.'
        : 'Use these results for group-level quality improvement.']),
      row(6, [`Dates: ${filters.from || 'Any start'} to ${filters.to || 'Any end'}`]),
      row(7, [dimensions[filters.group], 'People (minimum)', 'Assessed opportunities', filters.metric === 'hygiene' ? 'Performed' : 'Met', 'Rate', 'Status'], 2),
    ]
    const body = rows.map((entry, index) => row(index + 8, entry.hidden
      ? [entry.name, null, null, null, null, entry.status]
      : [entry.name, entry.people, entry.total, entry.met, entry.rate, 'Reportable']))
    add('xl/worksheets/sheet1.xml', `
      <worksheet xmlns="${spreadsheet}">
        <sheetViews><sheetView workbookViewId="0"><pane ySplit="7" topLeftCell="A8" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
        <cols>
          <col min="1" max="1" width="43" customWidth="1"/>
          <col min="2" max="2" width="20" customWidth="1"/>
          <col min="3" max="3" width="24" customWidth="1"/>
          <col min="4" max="5" width="14" customWidth="1"/>
          <col min="6" max="6" width="20" customWidth="1"/>
        </cols>
        <sheetData>${header.join('')}${body.join('')}</sheetData>
        <autoFilter ref="A7:F${7 + body.length}"/>
      </worksheet>`)
    return zip.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE' })
  }

  globalThis.RoundsWorkbook = { workbook }
})()
