import { jsPDF } from 'jspdf'

export type ReportRow = [string, string | number]

const peso = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

export function createAdminPdf(title: string, rows: ReportRow[]) {
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' })
  pdf.setProperties({ title, author: 'Gin & Novels' })

  const left = 48
  const right = 564
  const lineHeight = 16
  const drawHeader = () => {
    pdf.setFillColor('#f0ebe7')
    pdf.rect(left, 48, right - left, 94, 'F')
    pdf.setTextColor('#5f2245')
    pdf.setFont('helvetica', 'bold').setFontSize(10)
    pdf.text('GIN & NOVELS', left + 18, 76)
    pdf.setFont('times', 'normal').setFontSize(28)
    pdf.text(title, left + 18, 113)
  }

  drawHeader()
  let y = 172
  for (const [label, value] of rows) {
    pdf.setFont('helvetica', 'normal').setFontSize(11)
    const formattedValue = typeof value === 'number' && label.endsWith('(MXN)')
      ? peso.format(value)
      : String(value)
    const lines: string[] = pdf.splitTextToSize(formattedValue.normalize('NFC'), 260)
    for (const [index, line] of lines.entries()) {
      if (y > 730) {
        pdf.addPage()
        drawHeader()
        pdf.setFont('helvetica', 'normal').setFontSize(11)
        y = 172
      }
      if (index === 0) {
        pdf.setTextColor('#5f2245')
        pdf.text(label, left + 8, y)
      }
      pdf.setTextColor('#223064')
      pdf.text(line, right - 8, y, { align: 'right' })
      y += lineHeight
    }
    pdf.setDrawColor('#e1d7dc')
    pdf.line(left, y - 6, right, y - 6)
    y += 13
  }

  return pdf
}
