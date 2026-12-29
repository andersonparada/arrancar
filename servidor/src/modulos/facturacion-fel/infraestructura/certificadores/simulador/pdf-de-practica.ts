const LEYENDA = 'PRÁCTICA: SIN VALIDEZ FISCAL';

/** El texto de un PDF va en WinAnsi: la tilde se escribe en octal y lo que abre o cierra cadena, con barra. */
const enCadena = (texto: string) =>
  texto
    .replace(/[\\()]/g, (caracter) => `\\${caracter}`)
    .replace(/[^ -~]/g, (letra) => `\\${letra.charCodeAt(0).toString(8)}`);

function contenido(lineas: readonly string[]): string {
  const texto = lineas.map(
    (linea, i) => `BT /F1 ${i === 0 ? 16 : 11} Tf 36 ${780 - i * 24} Td (${enCadena(linea)}) Tj ET`,
  );
  return texto.join('\n');
}

const objetos = (flujo: string) => [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
  `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
];

/** Un PDF de una página que solo dice que es de práctica y de qué autorización es. No imita una factura real. */
export function pdfDePractica(autorizacion: string): Uint8Array {
  const flujo = contenido([LEYENDA, 'Documento del simulador. No es una factura.', `Autorización: ${autorizacion}`]);
  let pdf = '%PDF-1.4\n';
  const posiciones = objetos(flujo).map((cuerpo, i) => {
    const posicion = pdf.length;
    pdf += `${i + 1} 0 obj\n${cuerpo}\nendobj\n`;
    return posicion;
  });
  const tabla = pdf.length;
  const entradas = posiciones.map((posicion) => `${String(posicion).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `xref\n0 ${posiciones.length + 1}\n0000000000 65535 f \n${entradas}`;
  pdf += `trailer\n<< /Size ${posiciones.length + 1} /Root 1 0 R >>\nstartxref\n${tabla}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
