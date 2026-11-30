import { describe, expect, it } from 'vitest';
import { avisoDeLibrosAtrasados } from './atraso-de-libros.js';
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

describe('avisoDeLibrosAtrasados (P-5)', () => {
  const datos = { fechaDeInicio: '2026-01-01', hoy: '2026-09-29' };

  it('sin impresiones, avisa si el mes del inicio terminó hace más de dos meses', () => {
    expect(avisoDeLibrosAtrasados({ ...datos, ultimoImpreso: null })).toContain('desde 2026-01');
    expect(avisoDeLibrosAtrasados({ fechaDeInicio: '2026-07-01', hoy: '2026-09-29', ultimoImpreso: null })).toBeNull();
  });

  it('con impresiones, mira el mes que sigue al último impreso; después de diciembre, enero', () => {
    expect(avisoDeLibrosAtrasados({ ...datos, ultimoImpreso: { ejercicio: 2026, mes: 5 } })).toContain('2026-06');
    expect(avisoDeLibrosAtrasados({ ...datos, ultimoImpreso: { ejercicio: 2026, mes: 6 } })).toBeNull();
    expect(avisoDeLibrosAtrasados({ ...datos, ultimoImpreso: { ejercicio: 2025, mes: 13 } })).toContain('2026-01');
  });
});
