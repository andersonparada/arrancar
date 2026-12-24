import PDFDocument from 'pdfkit';
import { describe, expect, it } from 'vitest';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { dibujarEncabezadoDeLaTabla, dibujarFilasDeLaHoja } from '../../../core/impresion/pdf/tabla-del-pdf.js';
import { COLUMNAS_DE_DINERO, type FilaDelLibro, type MontosDelLibro } from '../../dominio/libro/fila-del-libro.js';
import { columnasDeLaTabla } from './columnas-de-la-tabla.js';
import { dibujarHojaDeResumen } from './hoja-de-resumen.js';
import { paginarLibro } from '../../dominio/libro/paginacion-del-libro.js';
import { resumenDelLibro } from '../../dominio/libro/resumen-del-libro.js';
import { columnasDeLaTabla as columnasDeVentas } from '../../../libro-de-ventas/infraestructura/pdf/columnas-de-la-tabla.js';

/** Cada texto que pdfkit escribe de verdad, con su lugar y su letra. */
function pincelQueMide() {
  const doc = new PDFDocument({ size: [936, 612], margins: { top: 0, left: 0, bottom: 0, right: 0 } });
  const escritos: { texto: string; x: number; y: number; letra: number; alto: number; cabe: number }[] = [];
  const original = doc.text.bind(doc);
  doc.text = ((...[texto, x, y, opciones]: [string, number, number, PDFKit.Mixins.TextOptions]) => {
    const letra = (doc as unknown as { _fontSize: number })._fontSize;
    const alto = doc.heightOfString(texto, { width: opciones.width! });
    escritos.push({ texto, x, y, letra, alto, cabe: opciones.height ?? Infinity });
    return original(texto, x, y, opciones);
  }) as typeof doc.text;
  return { pincel: new PincelDelPdf(doc), escritos };
}

const montos = () => Object.fromEntries(COLUMNAS_DE_DINERO.map((c) => [c, 0])) as unknown as MontosDelLibro;
const fila = (numero: string, indice: number) =>
  ({
    ...montos(),
    numeroDeFila: indice + 1,
    fecha: '2026-12-01',
    tipoDte: 'FACT',
    serie: 'EJEMPLO',
    numero,
    nit: '99999000312',
    nombre: `Proveedor ${indice + 1}`,
    total: 100,
  }) as unknown as FilaDelLibro;

function dibujar(numeros: string[]) {
  const { pincel, escritos } = pincelQueMide();
  const filas = numeros.map(fila);
  const pagina = { numero: 1, filas, vienen: null, acumulado: montos(), esUltima: true };
  dibujarFilasDeLaHoja(pincel, columnasDeLaTabla('completo'), pagina);
  const de = (texto: string) => escritos.find((e) => e.texto === texto)!;
  return { escritos, de };
}

describe('posiciones en el PDF de los libros (4O1, 4O2, 4O5)', () => {
  const largo = '2026-12-ARRENDANTE';

  it('un número en dos renglones no se monta y la fila siguiente empieza debajo', () => {
    const { escritos, de } = dibujar([largo, '2026-12-SERVICIOS', '7']);

    const renglones = escritos.filter((e) => e.x === de('2026-12-').x && e.texto !== '7');
    expect(renglones.map((r) => r.texto).join('')).toBe(`${largo}2026-12-SERVICIOS`);
    for (let i = 1; i < renglones.length; i++) {
      expect(renglones[i]!.y - renglones[i - 1]!.y).toBeGreaterThanOrEqual(renglones[i - 1]!.letra);
    }
    expect(de('Proveedor 2').y - de('Proveedor 1').y).toBe(18);
    expect(de('7').y).toBeGreaterThan(renglones.at(-1)!.y + renglones.at(-1)!.letra);
  });

  it('las 32 filas de una hoja, aunque todas partan su número, siguen en la hoja y sobre el total', () => {
    const { escritos, de } = dibujar(Array.from({ length: 32 }, () => largo));

    const total = de('Total del período');
    const ultimo = Math.max(...escritos.filter((e) => e !== total && e.y < total.y).map((e) => e.y + e.letra));
    expect(escritos.filter((e) => e.texto.startsWith('Proveedor '))).toHaveLength(32);
    expect(ultimo).toBeLessThanOrEqual(total.y + 0.01);
    expect(total.y).toBeLessThanOrEqual(553.01);
  });

  it('con filas de un renglón nada cambia de lugar', () => {
    const { de } = dibujar(['1', '2']);

    expect([de('Proveedor 1').y, de('Proveedor 2').y, de('Total del período').y]).toEqual([136, 148, 532]);
  });

  it.each(['general', 'de_ingresos', 'primario_pecuario'] as const)(
    'ningún encabezado del libro de ventas %s se corta',
    (tipo) => {
      const { pincel, escritos } = pincelQueMide();

      dibujarEncabezadoDeLaTabla(pincel, columnasDeVentas(tipo));

      for (const titulo of escritos) expect(titulo.alto, titulo.texto).toBeLessThanOrEqual(titulo.cabe);
    },
  );

  it('el título del resumen va debajo del «Período», sin montarse (4O2)', () => {
    const { pincel, escritos } = pincelQueMide();
    pincel.texto('Período: diciembre de 2026', { x: 30, y: 74, ancho: 600 }, { tamano: 8 });
    const resumen = resumenDelLibro([]);

    dibujarHojaDeResumen(pincel, {
      empresa: { nombre: 'E', nit: null },
      periodo: '2026-12-01',
      tipoDeLibro: 'completo',
      libro: paginarLibro([]),
      resumen,
      leyenda: [],
      primerFolio: null,
      auxiliar: false,
    });

    const [periodo, titulo, primera] = escritos;
    expect(titulo!.texto).toBe('Resumen mensual');
    expect(titulo!.y).toBeGreaterThanOrEqual(periodo!.y + periodo!.alto);
    expect(primera!.y).toBeGreaterThanOrEqual(titulo!.y + titulo!.alto);
  });
});
