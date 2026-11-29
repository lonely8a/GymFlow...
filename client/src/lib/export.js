import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { soles, fecha, fechaHora } from './format';

const nombreArchivo = (rep, ext) =>
  `${rep.titulo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_')}.${ext}`;
const filasComoMatriz = (rep) => rep.filas.map((f) => rep.columnas.map(([k]) => f[k] ?? ''));

function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** CSV con BOM para que Excel respete las tildes. */
export function exportarCSV(rep) {
  const esc = (v) => `"${String(v).replaceAll('"', '""')}"`;
  const lineas = [rep.columnas.map(([, t]) => esc(t)).join(','), ...filasComoMatriz(rep).map((r) => r.map(esc).join(','))];
  descargar(new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' }), nombreArchivo(rep, 'csv'));
}

/** XLSX con SheetJS: hoja de datos + hoja de resumen. */
export function exportarXLSX(rep) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([rep.columnas.map(([, t]) => t), ...filasComoMatriz(rep)]);
  ws['!cols'] = rep.columnas.map(([k, t]) => ({ wch: Math.max(t.length + 2, ...rep.filas.slice(0, 50).map((f) => String(f[k] ?? '').length + 2), 10) }));
  XLSX.utils.book_append_sheet(wb, ws, 'Datos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Indicador', 'Valor'], ...Object.entries(rep.resumen)]), 'Resumen');
  XLSX.writeFile(wb, nombreArchivo(rep, 'xlsx'));
}

/** PDF con jsPDF + autoTable. */
export function exportarPDF(rep, gimnasio = 'GymFlow') {
  const doc = new jsPDF({ orientation: rep.columnas.length > 5 ? 'landscape' : 'portrait' });
  doc.setFontSize(14).text(gimnasio, 14, 16);
  doc.setFontSize(11).text(rep.titulo, 14, 23);
  doc.setFontSize(8).setTextColor(120).text(`Generado: ${fechaHora(new Date())}`, 14, 28).setTextColor(0);
  autoTable(doc, {
    startY: 32,
    head: [rep.columnas.map(([, t]) => t)],
    body: filasComoMatriz(rep),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [79, 70, 229] },
  });
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [['Indicador', 'Valor']],
    body: Object.entries(rep.resumen).map(([k, v]) => [k, String(v)]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [30, 41, 59] },
    tableWidth: 90,
  });
  doc.save(nombreArchivo(rep, 'pdf'));
}

/** Comprobante de pago / constancia de membresía en PDF (RF-09). */
export function comprobantePDF(p) {
  const doc = new jsPDF({ format: 'a5' });
  doc.setFontSize(16).text(p.gimnasio, 14, 18);
  doc.setFontSize(9).setTextColor(100).text(`RUC ${p.gimnasio_ruc || '-'}  |  ${p.gimnasio_direccion || ''}`, 14, 24).setTextColor(0);
  doc.setFontSize(12).text('COMPROBANTE DE PAGO DE MEMBRESÍA', 14, 36);
  doc.setFontSize(9).text(`N.º ${p.id.slice(0, 8).toUpperCase()}`, 14, 42);
  autoTable(doc, {
    startY: 48,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 1.5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    body: [
      ['Socio', `${p.nombres} ${p.apellidos}`],
      ['Documento', `${p.tipo_documento} ${p.nro_documento}`],
      ['Plan', p.plan],
      ['Vigencia', `${fecha(p.fecha_inicio)} al ${fecha(p.fecha_fin)}`],
      ['Medio de pago', p.metodo.toUpperCase() + (p.codigo_operacion ? `  (Op. ${p.codigo_operacion})` : '')],
      ['Fecha de pago', fechaHora(p.fecha_pago)],
      ['Estado', p.estado.toUpperCase()],
      ['MONTO', soles(p.monto)],
    ],
  });
  doc.setFontSize(8).setTextColor(120).text('Documento interno de control. No reemplaza una boleta o factura electrónica de SUNAT.', 14, doc.lastAutoTable.finalY + 12);
  doc.save(`comprobante_${p.id.slice(0, 8)}.pdf`);
}
