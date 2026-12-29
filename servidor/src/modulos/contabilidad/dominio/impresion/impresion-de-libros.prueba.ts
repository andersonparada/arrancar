import { describe, expect, it } from 'vitest';
import { avisoDeLibrosAtrasados } from './atraso-de-libros.js';
import { exigirContinuidad } from './continuidad-de-impresion.js';
import { LINEAS_POR_HOJA, paginarDocumento, type DocumentoImpreso } from './documento-impreso.js';
import { FoliosHabilitadosInsuficientes, HabilitacionInvalida } from './errores-de-impresion.js';
import {
  avisoDeFolios,
  exigirFoliosSuficientes,
  foliosRestantes,
  habilitacionValida,
} from './habilitacion-de-folios.js';
import { exigirMesesCerrados, exigirSolicitudValida, mesesDeLaSolicitud } from './solicitud-de-libro.js';

const columnas = [{ titulo: 'A', peso: 1, alinear: 'left' as const }];
const documentoConFilas = (filas: number, bloques = 1): DocumentoImpreso => ({
  subtitulos: [],
  bloques: Array.from({ length: bloques }, () => ({
    titulo: null,
    columnas,
    filas: Array.from({ length: filas }, (_, i) => ({ celdas: [String(i)], estilo: 'normal' as const })),
  })),
});

describe('paginarDocumento', () => {
  it('un documento vacío tiene una hoja sin líneas', () => {
    const hojas = paginarDocumento({ subtitulos: [], bloques: [] });

    expect(hojas).toHaveLength(1);
    expect(hojas[0]!.lineas).toHaveLength(0);
  });

  it('reparte las líneas en hojas de tamaño fijo y repite el encabezado al seguir una tabla en otra hoja', () => {
    const hojas = paginarDocumento(documentoConFilas(LINEAS_POR_HOJA + 5));

    expect(hojas).toHaveLength(2);
    expect(hojas[0]!.lineas).toHaveLength(LINEAS_POR_HOJA);
    expect(hojas[1]!.lineas[0]).toMatchObject({ tipo: 'encabezado' });
    expect(hojas[1]!.lineas).toHaveLength(1 + 6);
  });

  it('repite el título con «(continúa)» y el encabezado en la hoja que sigue la tabla', () => {
    const documento = documentoConFilas(LINEAS_POR_HOJA + 5);
    documento.bloques[0]!.titulo = '1.1.01 Bancos';

    const hojas = paginarDocumento(documento);

    expect(hojas[0]!.lineas[0]).toEqual({ tipo: 'titulo', texto: '1.1.01 Bancos' });
    expect(hojas[1]!.lineas[0]).toEqual({ tipo: 'titulo', texto: '1.1.01 Bancos (continúa)' });
    expect(hojas[1]!.lineas[1]).toMatchObject({ tipo: 'encabezado' });
  });

  it('una tabla que no cabe con al menos una fila empieza en la hoja siguiente', () => {
    const documento = documentoConFilas(LINEAS_POR_HOJA - 3, 2);
    documento.bloques[1]!.titulo = 'Segunda';

    const hojas = paginarDocumento(documento);

    expect(hojas).toHaveLength(2);
    expect(hojas[0]!.lineas.at(-1)).toMatchObject({ tipo: 'fila' });
    expect(hojas[1]!.lineas[0]).toEqual({ tipo: 'titulo', texto: 'Segunda' });
  });

  it('un texto largo se parte en filas de continuación y cuenta para las hojas', () => {
    const largo = 'palabra '.repeat(60).trim();
    const documento: DocumentoImpreso = {
      subtitulos: [],
      bloques: [{ titulo: null, columnas, filas: [{ celdas: [largo], estilo: 'normal' }] }],
    };

    const filas = paginarDocumento(documento)[0]!.lineas.filter((l) => l.tipo === 'fila');

    expect(filas.length).toBeGreaterThan(1);
    expect(filas.map((l) => (l.tipo === 'fila' ? l.fila.celdas[0] : '')).join(' ')).toBe(largo);
  });

  it('cuántas hojas salen solo depende de cuántas filas hay', () => {
    expect(paginarDocumento(documentoConFilas(10, 2))).toHaveLength(1);
    expect(paginarDocumento(documentoConFilas(40, 2))).toHaveLength(3);
  });
});

describe('habilitación de folios', () => {
  it('valida la resolución y el rango', () => {
    expect(habilitacionValida({ resolucion: '  SAT-1  ', folioDesde: 1, folioHasta: 50 }).resolucion).toBe('SAT-1');
    expect(() => habilitacionValida({ resolucion: '', folioDesde: 1, folioHasta: 50 })).toThrow(HabilitacionInvalida);
    expect(() => habilitacionValida({ resolucion: 'x'.repeat(61), folioDesde: 1, folioHasta: 50 })).toThrow(
      HabilitacionInvalida,
    );
    expect(() => habilitacionValida({ resolucion: 'x', folioDesde: 0, folioHasta: 50 })).toThrow(HabilitacionInvalida);
    expect(() => habilitacionValida({ resolucion: 'x', folioDesde: 60, folioHasta: 50 })).toThrow(HabilitacionInvalida);
  });

  it('cuenta los folios que quedan y rechaza lo que pasa (P-7)', () => {
    const estado = { ultimoFolio: 40, habilitacion: { resolucion: 'x', folioDesde: 1, folioHasta: 50 } };

    expect(foliosRestantes(estado)).toBe(10);
    expect(() => exigirFoliosSuficientes(estado, 10)).not.toThrow();
    expect(() => exigirFoliosSuficientes(estado, 11)).toThrow(FoliosHabilitadosInsuficientes);
  });

  it('sin habilitación registrada no se revisa y no hay aviso', () => {
    const estado = { ultimoFolio: 40, habilitacion: null };

    expect(foliosRestantes(estado)).toBeNull();
    expect(() => exigirFoliosSuficientes(estado, 9999)).not.toThrow();
    expect(avisoDeFolios(estado)).toBeNull();
  });

  it('avisa con menos de 20 folios, contando lo que se va a imprimir', () => {
    const estado = { ultimoFolio: 0, habilitacion: { resolucion: 'x', folioDesde: 1, folioHasta: 30 } };

    expect(avisoDeFolios(estado)).toBeNull();
    expect(avisoDeFolios(estado, 11)).toContain('Quedan 19 folios');
  });
});

describe('solicitud de un libro', () => {
  const base = { libro: 'diario', ejercicio: 2026, desdeMes: 1, hastaMes: 3, modo: 'detallado' } as const;

  it('los meses de la solicitud no incluyen los anteriores al inicio de la contabilidad', () => {
    expect(mesesDeLaSolicitud({ ...base, desdeMes: 1, hastaMes: 4 }, '2026-03-15').map((m) => m.mes)).toEqual([3, 4]);
    expect(mesesDeLaSolicitud({ ...base, ejercicio: 2027, desdeMes: 1 }, '2026-03-15').map((m) => m.mes)).toEqual([
      1, 2, 3,
    ]);
  });

  it('rechaza meses fuera de orden, el resumido fuera del Diario, Inventarios parcial y rangos anteriores al inicio', () => {
    expect(() => exigirSolicitudValida({ ...base, desdeMes: 5, hastaMes: 3 }, '2026-01-01')).toThrow();
    expect(() => exigirSolicitudValida({ ...base, hastaMes: 14 }, '2026-01-01')).toThrow();
    expect(() => exigirSolicitudValida({ ...base, libro: 'mayor', modo: 'resumido' }, '2026-01-01')).toThrow();
    expect(() => exigirSolicitudValida({ ...base, libro: 'inventarios' }, '2026-01-01')).toThrow();
    expect(() => exigirSolicitudValida({ ...base, ejercicio: 2025 }, '2026-01-01')).toThrow();
    expect(() => exigirSolicitudValida({ ...base, hastaMes: 2 }, '2026-03-15')).toThrow();
    expect(() =>
      exigirSolicitudValida({ ...base, libro: 'inventarios', desdeMes: 1, hastaMes: 13 }, '2026-01-01'),
    ).not.toThrow();
  });

  it('pide los meses cerrados y nombra el primero que falta', () => {
    const meses = [1, 2, 3].map((mes) => ({ ejercicio: 2026, mes }));
    const existentes = [
      { ejercicio: 2026, mes: 1, estado: 'definitivo' as const },
      { ejercicio: 2026, mes: 2, estado: 'cerrado' as const },
      { ejercicio: 2026, mes: 3, estado: 'abierto' as const },
    ];

    expect(() => exigirMesesCerrados(meses.slice(0, 2), existentes)).not.toThrow();
    expect(() => exigirMesesCerrados(meses, existentes)).toThrow('2026-03');
    expect(() => exigirMesesCerrados(meses, existentes.slice(0, 2))).toThrow('2026-03');
  });
});

const hasta = (ejercicio: number, hastaMes: number, desdeMes = 1) => ({ ejercicio, desdeMes, hastaMes });

describe('avisoDeLibrosAtrasados (P-5)', () => {
  const datos = { fechaDeInicio: '2026-01-01', hoy: '2026-09-29' };

  it('sin impresiones, avisa si el mes del inicio terminó hace más de dos meses', () => {
    expect(avisoDeLibrosAtrasados({ ...datos, impresos: [] })).toContain('desde 2026-01');
    expect(avisoDeLibrosAtrasados({ fechaDeInicio: '2026-07-01', hoy: '2026-09-29', impresos: [] })).toBeNull();
  });

  it('con impresiones, mira el mes que sigue al último impreso; después de diciembre, enero', () => {
    expect(avisoDeLibrosAtrasados({ ...datos, impresos: [hasta(2026, 5)] })).toContain('2026-06');
    expect(avisoDeLibrosAtrasados({ ...datos, impresos: [hasta(2026, 6)] })).toBeNull();
    expect(avisoDeLibrosAtrasados({ ...datos, fechaDeInicio: '2025-01-01', impresos: [hasta(2025, 13)] })).toContain(
      '2026-01',
    );
  });

  it('con un hueco avisa del primer mes sin imprimir, no del siguiente al mayor impreso', () => {
    const impresos = [hasta(2026, 3, 3)];
    expect(avisoDeLibrosAtrasados({ ...datos, impresos })).toContain('desde 2026-01');
    expect(avisoDeLibrosAtrasados({ ...datos, impresos: [hasta(2026, 2), hasta(2026, 8, 4)] })).toContain('2026-03');
  });
});

describe('exigirContinuidad', () => {
  const base = { fechaDeInicio: '2026-03-01' };
  const pedir = (primeroPedido: { ejercicio: number; mes: number }, impresos: ReturnType<typeof hasta>[] = []) =>
    exigirContinuidad({ ...base, primeroPedido, impresos });

  it('el primer libro empieza en el mes del inicio de la contabilidad', () => {
    expect(() => pedir({ ejercicio: 2026, mes: 3 })).not.toThrow();
    expect(() => pedir({ ejercicio: 2026, mes: 4 })).toThrow('2026-03');
  });

  it('sigue al último mes impreso y no deja huecos; un mes anterior (una anulada) sí se repone', () => {
    const impresos = [hasta(2026, 5, 3)];
    expect(() => pedir({ ejercicio: 2026, mes: 6 }, impresos)).not.toThrow();
    expect(() => pedir({ ejercicio: 2026, mes: 7 }, impresos)).toThrow('2026-06');
    expect(() => pedir({ ejercicio: 2026, mes: 4 }, impresos)).not.toThrow();
  });

  it('tras diciembre sigue enero, o el 13 si ya se imprimió', () => {
    const impresos = [hasta(2026, 12, 3)];
    expect(() => pedir({ ejercicio: 2027, mes: 1 }, impresos)).not.toThrow();
    expect(() => pedir({ ejercicio: 2027, mes: 2 }, impresos)).toThrow('2027-01');
    expect(() => pedir({ ejercicio: 2027, mes: 1 }, [...impresos, hasta(2026, 13, 13)])).not.toThrow();
  });
});

describe('las firmas', () => {
  const columnas = [{ titulo: 'Concepto', peso: 100, alinear: 'left' as const }];
  const tabla = (titulo: string, filas: number) => ({
    titulo,
    columnas,
    filas: Array.from({ length: filas }, (_, i) => ({ celdas: [`${titulo} ${i + 1}`], estilo: 'normal' as const })),
  });
  const firmas = { ...tabla('Firmas', 4), indivisible: true };
  const textos = (hoja: { lineas: ReturnType<typeof paginarDocumento>[number]['lineas'] }) =>
    hoja.lineas.map((l) => (l.tipo === 'titulo' ? l.texto : l.tipo === 'fila' ? l.fila.celdas[0] : '·'));
  const paginar = (...bloques: ReturnType<typeof tabla>[]) => paginarDocumento({ subtitulos: [], bloques });

  it('si no caben, pasan enteras a otra hoja con las últimas filas de lo anterior', () => {
    const hojas = paginar(tabla('Flujo', 26), firmas);

    expect(hojas).toHaveLength(2);
    expect(textos(hojas[1]!).slice(0, 5)).toEqual(['Flujo (continúa)', '·', 'Flujo 24', 'Flujo 25', 'Flujo 26']);
    expect(textos(hojas[1]!).slice(5)).toEqual(['Firmas', '·', 'Firmas 1', 'Firmas 2', 'Firmas 3', 'Firmas 4']);
  });

  it('una tabla corta se va entera con ellas, sin dejar su título al pie', () => {
    const hojas = paginar(tabla('Balance', 23), tabla('Flujo', 2), firmas);

    expect(textos(hojas[0]!).at(-1)).toBe('Balance 23');
    expect(textos(hojas[1]!).slice(0, 4)).toEqual(['Flujo', '·', 'Flujo 1', 'Flujo 2']);
  });

  it('si caben, se quedan donde están', () => {
    expect(paginar(tabla('Flujo', 24), firmas)).toHaveLength(1);
  });

  it('el título de una sección no queda al pie de la hoja', () => {
    const bloque = tabla('Balance', 40);
    const filas = bloque.filas.map((f, i) => (i === 29 ? { ...f, conLaSiguiente: true } : f));

    const hojas = paginar({ ...bloque, filas });

    expect(textos(hojas[0]!).at(-1)).toBe('Balance 29');
    expect(textos(hojas[1]!)[2]).toBe('Balance 30');
  });
});
