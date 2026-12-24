import PDFDocument from 'pdfkit';
import { describe, expect, it } from 'vitest';
import { PincelDelPdf, type Estilo } from './pincel-del-pdf.js';

/** Lo que el pincel manda escribir, sin generar el PDF. */
function escribir(texto: string, ancho: number, estilo: Partial<Estilo> = {}) {
  const doc = new PDFDocument();
  const pincel = new PincelDelPdf(doc);
  const escrito: { texto: string; y: number; ancho: number; natural: number }[] = [];
  doc.text = ((valor: string, _x: number, y: number) => {
    escrito.push({ texto: valor, y, ancho, natural: doc.widthOfString(valor) });
    return doc;
  }) as unknown as typeof doc.text;
  pincel.texto(texto, { x: 0, y: 100, ancho }, { tamano: 6.5, ...estilo });
  return escrito;
}

describe('un dato que no se puede recortar', () => {
  it('sin pedirlo, lo que no cabe se sigue recortando con «…»', () => {
    expect(escribir('2026-11-ARRENDAMIENTO-0001', 46)[0]!.texto).toContain('…');
  });

  it('lo que cabe con aire va en un renglón y con la letra de los demás', () => {
    const escrito = escribir('2026-11-0001', 58, { completo: true });

    expect(escrito.map((e) => e.texto)).toEqual(['2026-11-0001']);
    expect(escrito[0]!.natural).toBeLessThanOrEqual(55.01);
    expect(escrito[0]!.y).toBe(100);
  });

  it('lo que quedaría pegado a la columna siguiente se parte sin achicar la letra (3O7)', () => {
    const escrito = escribir('2026-11-ARRENDANTE99999000312', 58, { completo: true, maximo: 40 });

    expect(escrito.map((e) => e.texto).join('')).toBe('2026-11-ARRENDANTE99999000312');
    expect(escrito).toHaveLength(2);
    for (const renglon of escrito) expect(renglon.natural).toBeLessThanOrEqual(55.01);
  });

  it('con 40 caracteres va en dos renglones, entero y sin salirse de su columna', () => {
    const numero = '2026-11-ARRENDAMIENTO-DE-BODEGAS-0000001';

    const escrito = escribir(numero, 58, { completo: true, maximo: 40 });

    expect(escrito.map((e) => e.texto).join('')).toBe(numero);
    expect(escrito).toHaveLength(2);
    expect(escrito[1]!.y).toBeGreaterThan(escrito[0]!.y);
    for (const renglon of escrito) expect(renglon.natural).toBeLessThanOrEqual(55.01);
  });
});
