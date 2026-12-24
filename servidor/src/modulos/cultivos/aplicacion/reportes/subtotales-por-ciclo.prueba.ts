import { describe, expect, it } from 'vitest';
import type { FilaDeReporte, ReporteTabular } from '../dto/reporte.dto.js';
import { hojasDeReporte } from './hojas-de-reporte.js';
import { subtotalesPorCiclo } from './subtotales-por-ciclo.js';

const fila = (ciclo: string, parcela: string, ...[ingresos = null, margen = null]: (string | null)[]) => ({
  ciclo,
  parcela,
  ingresos,
  margen,
});

const pedir = (filas: ReturnType<typeof fila>[], vaciados: string[] = []) =>
  subtotalesPorCiclo({
    veTodasLasBodegas: true,
    filas,
    sumar: ['ingresos', 'margen'],
    vaciadas: vaciados.length > 0 ? ['margen'] : [],
    ciclosVaciados: new Set(vaciados),
  }).filas;

describe('subtotales por ciclo de la rentabilidad por parcela', () => {
  it('suma en centavos cada ciclo con más de una parcela', () => {
    const filas = [fila('A', 'P1', '0.10', '0.10'), fila('A', 'P2', '0.20', null), fila('B', 'P3', '5.00', '5.00')];

    expect(pedir(filas)).toEqual([
      expect.objectContaining({ ciclo: 'A', parcela: 'Subtotal del ciclo', ingresos: '0.30', margen: '0.10' }),
    ]);
  });

  it('una parcela y lo cosechado sin parcela no llevan subtotal', () => {
    expect(pedir([fila('A', 'P1', '1.00', '1.00'), fila('A', 'Sin parcela', null, null)])).toEqual([]);
  });

  it('la columna vacía por alcance queda vacía solo en el ciclo al que le pasa', () => {
    const filas = [
      fila('A', 'P1', '1.00', null),
      fila('A', 'P2', '1.00', null),
      fila('B', 'P3', '2.00', '2.00'),
      fila('B', 'P4', '2.00', '2.00'),
    ];

    expect(pedir(filas, ['A']).map((s) => [s.ingresos, s.margen])).toEqual([
      ['2.00', null],
      ['4.00', '4.00'],
    ]);
  });
});

describe('lo cosechado y el costo por unidad del subtotal', () => {
  const parcela = (nombre: string, cosechado: string, costoNeto: string | null) => ({
    ciclo: 'A',
    parcela: nombre,
    cosechado,
    costoNeto,
  });
  const filas = [
    parcela('P1', '100.0000', '6000.00'),
    parcela('P2', '60.0000', '6000.00'),
    parcela('Sin parcela', '40.0000', null),
  ];
  const subtotal = (cambios: { filas?: FilaDeReporte[]; veTodasLasBodegas?: boolean } = {}) =>
    subtotalesPorCiclo({
      ...{ filas, sumar: ['costoNeto'], vaciadas: [], ciclosVaciados: new Set(), veTodasLasBodegas: true },
      ...cambios,
    }).filas[0];

  it('suma también lo cosechado sin parcela y divide el costo neto entre todo', () => {
    expect(subtotal()).toMatchObject({ cosechado: '200.0000', costoNeto: '12000.00', costoPorUnidad: '60.00' });
  });

  it('sin ver todas las bodegas el promedio sale vacío', () => {
    expect(subtotal({ veTodasLasBodegas: false })).toMatchObject({ cosechado: '200.0000', costoPorUnidad: null });
  });

  it('con unidades distintas no suma lo cosechado ni saca promedio', () => {
    const distintas = filas.map((una) => ({ ...una, unidadesDistintas: 'si' }));

    expect(subtotal({ filas: distintas })).toMatchObject({ cosechado: null, costoPorUnidad: null });
  });

  it('sin nada cosechado no hay promedio', () => {
    const vacias = [parcela('P1', '0.0000', '10.00'), parcela('P2', '0.0000', '10.00')];

    expect(subtotal({ filas: vacias })).toMatchObject({ cosechado: '0.0000', costoPorUnidad: null });
  });
});

describe('los subtotales en el Excel', () => {
  it('van después de la última fila de su ciclo y antes del total', () => {
    const columnas = [{ clave: 'ciclo', titulo: 'Ciclo', tipo: 'texto' as const }];
    const de = (ciclo: string) => ({ ciclo });
    const reporte: ReporteTabular = {
      ...{ clave: 'rentabilidad', titulo: 'Rentabilidad', empresa: { nombre: 'Finca', nit: null } },
      ...{ desde: '2026-01-01', hasta: '2026-12-31', columnas, filas: [], totales: null, notas: [] },
      secciones: [
        {
          ...{ clave: 'por-parcela', titulo: 'Por parcela', columnas, notas: [], totales: { ciclo: null } },
          filas: [de('A'), de('A'), de('B')],
          subtotales: { por: 'ciclo', filas: [{ ciclo: 'A' }] },
        },
      ],
    };

    const [, seccion] = hojasDeReporte(reporte);

    expect(seccion!.filas).toEqual([['A'], ['A'], ['A'], ['B'], ['Totales']]);
  });
});
