import { describe, expect, it } from 'vitest';
import { cifrasDeLaDeclaracion } from './cifras-de-la-declaracion.js';
import type { DocumentoDelLibro } from './documento-del-libro.js';
import { libroDelPeriodo } from './libro-del-periodo.js';
import { paginarLibro } from './paginacion-del-libro.js';
import { tipoDeLibroDe, TITULO_DEL_LIBRO } from './tipo-de-libro.js';

let consecutivo = 0;

/** Una factura de Q1,000.00 gravada de bienes con IVA Q120.00 (centavos); `cambios` la ajusta. */
const documento = (cambios: Partial<DocumentoDelLibro> = {}): DocumentoDelLibro => {
  consecutivo += 1;
  return {
    id: `doc-${consecutivo}`,
    tipo: 'factura',
    tipoDte: 'FACT',
    fechaEmision: '2026-11-10',
    serie: 'A',
    numero: String(consecutivo),
    nitDelReceptor: '576937K',
    nombreDelReceptor: 'Cliente de prueba',
    regimenIvaDeLaEmpresa: 'general',
    estado: 'vigente',
    causaDeAnulacion: null,
    total: 112_000,
    gravadoBienes: 100_000,
    gravadoServicios: 0,
    exento: 0,
    exportacion: 0,
    iva: 12_000,
    otrosImpuestos: 0,
    documentoQueModifica: null,
    ...cambios,
  };
};

const general = (documentos: DocumentoDelLibro[]) => libroDelPeriodo(documentos, 'general');

describe('libro de ventas del período', () => {
  it('reparte la factura en sus columnas y suma el débito', () => {
    const libro = general([documento(), documento({ gravadoBienes: 0, gravadoServicios: 100_000 })]);

    expect(libro.resumen.totales).toMatchObject({
      bienes: 100_000,
      servicios: 100_000,
      ivaDebito: 24_000,
      total: 224_000,
      ingresos: 200_000,
    });
    expect(libro.resumen.debitoFiscalDelPeriodo).toBe(24_000);
  });

  it('la nota de crédito resta y la de débito suma', () => {
    const credito = documento({
      tipo: 'nota_de_credito',
      tipoDte: 'NCRE',
      total: 11_200,
      gravadoBienes: 10_000,
      iva: 1_200,
    });
    const debito = documento({ tipo: 'nota_de_debito', tipoDte: 'NDEB', total: 5_600, gravadoBienes: 5_000, iva: 600 });

    const { resumen } = general([documento(), credito, debito]);

    expect(resumen.totales.ivaDebito).toBe(12_000 - 1_200 + 600);
    expect(resumen.totales.total).toBe(112_000 - 11_200 + 5_600);
    expect(resumen.cantidadDeOperaciones).toBe(3);
  });

  it('las notas de abono van al final, en el anexo, y no suman a los totales ni a las operaciones', () => {
    const abono = documento({ tipo: 'nota_de_abono', tipoDte: 'NABN', total: 50_000, gravadoBienes: 50_000, iva: 0 });

    const libro = general([abono, documento()]);

    expect(libro.filas.map((f) => [f.numeroDeFila, f.esAnexo])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect(libro.filas[1]).toMatchObject({ notasDeAbono: 50_000, total: 0, bienes: 0, ivaDebito: 0 });
    expect(libro.resumen.totales.notasDeAbono).toBe(50_000);
    expect(libro.resumen.totales.total).toBe(112_000);
    expect(libro.resumen.cantidadDeOperaciones).toBe(1);
  });

  it('la factura especial va en su columna, sin débito, y no cuenta como operación', () => {
    const especial = documento({ tipo: 'factura_especial_recibida', tipoDte: 'FESP' });

    const { resumen, filas } = general([especial]);

    expect(filas[0]).toMatchObject({ facturaEspecial: 100_000, ivaDebito: 0, total: 0, ingresos: 0 });
    expect(resumen.debitoFiscalDelPeriodo).toBe(0);
    expect(resumen.cantidadDeOperaciones).toBe(0);
  });

  it('un documento anulado por el emisor queda en cero con el texto de la causa', () => {
    const anulado = documento({ estado: 'anulado', causaDeAnulacion: 'fel_anulada_en_la_sat' });

    const { filas, resumen } = general([anulado, documento()]);

    expect(filas[0]).toMatchObject({
      anulado: true,
      nombre: 'Anulado por el emisor (SAT o talonario)',
      nit: null,
      total: 0,
      ivaDebito: 0,
    });
    expect(resumen.anulados).toBe(1);
    expect(resumen.totales.total).toBe(112_000);
    expect(resumen.cantidadDeOperaciones).toBe(1);
  });

  it('las exportaciones y lo exento se separan de lo gravado; los otros impuestos quedan fuera de los ingresos', () => {
    const exportacion = documento({ total: 50_000, gravadoBienes: 0, exportacion: 50_000, iva: 0 });
    const exento = documento({ total: 30_500, gravadoBienes: 0, exento: 30_000, otrosImpuestos: 500, iva: 0 });

    const { resumen } = general([exportacion, exento]);

    expect(resumen.totales).toMatchObject({
      exportacion: 50_000,
      exentoYNoAfecto: 30_000,
      ventasLocales: 30_000,
      ingresos: 80_000,
      total: 80_500,
    });
  });

  it('un mes sin documentos da un libro vacío con una hoja de filas y la del resumen', () => {
    const libro = general([]);

    expect(libro.filas).toEqual([]);
    expect(paginarLibro(libro.filas).hojas).toBe(2);
  });

  it('el título y las columnas dependen del régimen', () => {
    expect(tipoDeLibroDe('general')).toBe('general');
    expect(tipoDeLibroDe('pequeno_contribuyente')).toBe('de_ingresos');
    expect(tipoDeLibroDe('primario_pecuario')).toBe('primario_pecuario');
    expect(TITULO_DEL_LIBRO.general).toBe('Libro de ventas y servicios prestados');
    expect(TITULO_DEL_LIBRO.primario_pecuario).toContain('Auxiliar');
    expect(TITULO_DEL_LIBRO.pequeno_contribuyente).toContain('Auxiliar');
  });
});

describe('cifras para la declaración', () => {
  const claves = (cifras: ReturnType<typeof cifrasDeLaDeclaracion>) =>
    Object.fromEntries(cifras.map((c) => [c.clave, c.valor]));

  it('un mes sin ventas responde todo en 0.00, nunca vacío', () => {
    const cifras = cifrasDeLaDeclaracion({ resumen: general([]).resumen, retencionesDeIva: 0 });

    expect(claves(cifras)).toMatchObject({
      debito: '0.00',
      retenciones_de_iva: '0.00',
      ingresos: '0.00',
      cantidad_de_operaciones: '0',
      monto_de_operaciones: '0.00',
    });
  });

  it('lleva el débito, lo exento, las exportaciones, las operaciones y las retenciones, sin abonos ni especiales', () => {
    const documentos = [
      documento(),
      documento({ total: 50_000, gravadoBienes: 0, exportacion: 50_000, iva: 0 }),
      documento({ tipo: 'nota_de_abono', tipoDte: 'NABN' }),
      documento({ tipo: 'factura_especial_recibida', tipoDte: 'FESP' }),
    ];

    const cifras = claves(cifrasDeLaDeclaracion({ resumen: general(documentos).resumen, retencionesDeIva: 3_000 }));

    expect(cifras).toMatchObject({
      debito: '120.00',
      ventas_gravadas_bienes: '1000.00',
      exportaciones: '500.00',
      ingresos: '1500.00',
      cantidad_de_operaciones: '2',
      monto_de_operaciones: '1620.00',
      retenciones_de_iva: '30.00',
    });
  });
});
