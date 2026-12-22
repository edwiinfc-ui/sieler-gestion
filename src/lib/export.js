import { slug, fmtDate } from './utils'

// columnas: [{ label, value: (row) => string|number }]
function tabla(filas, columnas) {
  return [columnas.map((c) => c.label), ...filas.map((r) => columnas.map((c) => { const v = c.exportar ? c.exportar(r) : c.value ? c.value(r) : r[c.key]; return v ?? '' }))]
}

function descargar(blob, nombre) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 500)
}

export function exportarCSV(titulo, filas, columnas) {
  const t = tabla(filas, columnas)
  const csv = t.map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
  descargar(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `${slug(titulo)}.csv`)
}

export async function exportarExcel(titulo, filas, columnas) {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.aoa_to_sheet(tabla(filas, columnas))
  ws['!cols'] = columnas.map(() => ({ wch: 22 }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, titulo.slice(0, 31))
  XLSX.writeFile(wb, `${slug(titulo)}.xlsx`)
}

export async function nuevoPDF(empresa, titulo, subtitulo = '') {
  const { jsPDF } = await import('jspdf')
  const auto = (await import('jspdf-autotable')).default
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = 16
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(20)
  doc.text(empresa.razonSocial || 'Sieler Servicios Integrales', 14, y)
  y += 5
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(100)
  doc.text(`CUIT ${empresa.cuit || ''} · ${empresa.direccion || ''}`, 14, y); y += 4
  doc.text(`Tel. ${empresa.telefono || ''} · ${empresa.email || ''}`, 14, y); y += 4
  doc.setDrawColor(200); doc.line(14, y, W - 14, y); y += 8
  doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
  doc.text(titulo, 14, y); y += 5
  if (subtitulo) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); doc.text(subtitulo, 14, y); y += 5 }
  doc.setTextColor(20)
  const ctx = {
    doc, W, y: y + 2,
    salto(alto = 10) { if (this.y + alto > doc.internal.pageSize.getHeight() - 16) { doc.addPage(); this.y = 18 } },
    campo(label, valor, ancho = W - 28) {
      this.salto(10)
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(110); doc.text(label.toUpperCase(), 14, this.y)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(20)
      const lineas = doc.splitTextToSize(String(valor || '—'), ancho)
      doc.text(lineas, 14, this.y + 4.5)
      this.y += 6 + lineas.length * 4.5
    },
    campos2(pares) {
      this.salto(12)
      const col = (W - 28) / 2
      pares.forEach(([l, v], i) => {
        const x = 14 + (i % 2) * col
        if (i % 2 === 0 && i > 0) this.y += 11
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(110); doc.text(l.toUpperCase(), x, this.y)
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(20); doc.text(doc.splitTextToSize(String(v || '—'), col - 4)[0], x, this.y + 4.5)
      })
      this.y += 13
    },
    titulo(t) { this.salto(12); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(t, 14, this.y); this.y += 6 },
    texto(t) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
      for (const l of doc.splitTextToSize(String(t || ''), W - 28)) { this.salto(6); doc.text(l, 14, this.y); this.y += 4.8 }
      this.y += 2
    },
    tabla(head, body) {
      auto(doc, { startY: this.y, head: [head], body, styles: { fontSize: 8.5, cellPadding: 2 }, headStyles: { fillColor: [31, 111, 209] }, margin: { left: 14, right: 14 } })
      this.y = doc.lastAutoTable.finalY + 6
    },
    imagen(dataUrl, w = 60, h = 45, x = 14) {
      if (!dataUrl) return
      this.salto(h + 4)
      try { doc.addImage(dataUrl, dataUrl.includes('image/png') ? 'PNG' : 'JPEG', x, this.y, w, h, undefined, 'FAST') } catch {}
    },
    guardar(nombre) {
      const n = doc.getNumberOfPages()
      for (let i = 1; i <= n; i++) {
        doc.setPage(i); doc.setFontSize(7); doc.setTextColor(140)
        doc.text(`${empresa.razonSocial || ''} · Generado el ${fmtDate(new Date().toISOString())} · Página ${i} de ${n}`, 14, doc.internal.pageSize.getHeight() - 8)
      }
      doc.save(`${slug(nombre)}.pdf`)
    },
  }
  return ctx
}

export async function exportarPDFTabla(empresa, titulo, filas, columnas) {
  const p = await nuevoPDF(empresa, titulo, `${filas.length} registros`)
  const t = tabla(filas, columnas)
  p.tabla(t[0], t.slice(1).map((f) => f.map(String)))
  p.guardar(titulo)
}
