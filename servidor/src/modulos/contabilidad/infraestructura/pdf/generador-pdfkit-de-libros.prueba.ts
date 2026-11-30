import { describe, expect, it } from 'vitest';
import type { DatosDelPdfDeLibro, SelloDelPdf } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { paginarDocumento, type DocumentoImpreso } from '../../dominio/impresion/documento-impreso.js';
import { GeneradorPdfkitDeLibros } from './generador-pdfkit-de-libros.js';

const columnas = [
  { titulo: 'Cuenta', peso: 70, alinear: 'left' as const },
  { titulo: 'Debe', peso: 15, alinear: 'right' as const },
  { titulo: 'Haber', peso: 15, alinear: 'right' as const },
];

const documento = (filas: string[][]): DocumentoImpreso => ({
  subtitulos: ['enero a marzo de 2026'],
  bloques: [
    {
      titulo: 'Partidas',
      columnas,
      filas: filas.map((celdas) => ({ celdas, estilo: 'normal' as const })),
    },
  ],
});

function datos(filas: string[][], sello: SelloDelPdf = { tipo: 'folio', primerFolio: 7 }): DatosDelPdfDeLibro {
  return {
    empresa: { nombre: 'Rancho Ñandú, S. A.', nit: '1234567' },
    titulo: 'Libro Diario',
    subtitulos: ['enero a marzo de 2026'],
    hojas: paginarDocumento(documento(filas)),
    sello,
    resolucion: 'SAT-2026-001',
    leyenda: null,
  };
}

const textoDelPdf = (pdf: Buffer) => pdf.toString('latin1');
const paginasDe = (pdf: Buffer) => (textoDelPdf(pdf).match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const generador = new GeneradorPdfkitDeLibros();

describe('PDF de los libros contables con pdfkit', () => {
  it('dibuja una página por hoja del dominio, que es un folio', async () => {
    const filas = Array.from({ length: 70 }, (_, i) => [`1.1.01 Caja ${i}`, '10.00', '']);

    const pdf = await generador.generar(datos(filas));

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(paginasDe(pdf)).toBe(datos(filas).hojas.length);
    expect(paginasDe(pdf)).toBe(3);
  });

  it('un documento vacío también sale, con una página', async () => {
    expect(paginasDe(await generador.generar(datos([])))).toBe(1);
  });

  it('copia, anexo y constancia salen con su sello', async () => {
    for (const sello of [
      { tipo: 'copia' },
      { tipo: 'anexo', folios: '7 a 9 del Libro Diario' },
      { tipo: 'constancia' },
    ] as const) {
      expect(paginasDe(await generador.generar(datos([['a', '1.00', '']], sello)))).toBe(1);
    }
  });

  it('no lleva enlaces, scripts ni archivos incrustados', async () => {
    const pdf = textoDelPdf(await generador.generar(datos([['javascript:alert(1) http://127.0.0.1/x', '1.00', '']])));

    for (const peligro of ['/JS', '/JavaScript', '/URI', '/Launch', '/OpenAction', '/EmbeddedFile', '/Encrypt']) {
      expect(pdf).not.toContain(peligro);
    }
  });

  it('un texto de 20,000 caracteres, con controles y emoji, no tumba ni demora', async () => {
    const hostil = `\u0000${'W'.repeat(20000)}‮😀日本`;
    const inicio = performance.now();

    const pdf = await generador.generar(
      datos([
        [hostil, '1.00', ''],
        ['=cmd|x', '', '2.00'],
      ]),
    );

    expect(paginasDe(pdf)).toBe(1);
    expect(performance.now() - inicio).toBeLessThan(2000);
  });
});
