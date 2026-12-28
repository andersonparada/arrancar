/** GOCE-1a: el diario del goce (pruebas 4 y 5 del plan corregidas y la del mínimo del abogado). */
import { describe, expect, it } from 'vitest';
import { deCentavosEnteros } from '../calculo/dinero.js';
import { aEntero, type Fraccion } from '../calculo/fraccion.js';
import type { EntradaDeFiniquito, ReciboHistorico, SaldoInicialDeFiniquito } from '../calculo/finiquito/tipos.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { diarioDelGoce, type FechaDelGoce } from './diario-del-goce.js';
import { entradaDeGoce } from './goces.soporte.js';
import { saldoDeVacaciones } from './saldo-a-la-fecha.js';

const fechas = (desde: string, dias: number, piso: Fraccion | null = null): FechaDelGoce[] =>
  Array.from({ length: dias }, (_, i) => ({ fecha: sumarDias(desde, i), piso }));

/** La ventana del 12 de septiembre al 11 de diciembre de 2026: 91 días. */
const enLaVentana = (total: number): ReciboHistorico[] => [
  { desde: '2026-09-12', hasta: '2026-12-11', baseOrdinaria: total, baseVacaciones: total },
];

const alCierre = (cambios: Partial<EntradaDeFiniquito>) =>
  entradaDeGoce({ fechaDeFin: '2026-12-11', antiguedadDesde: '2025-12-12', ...cambios });

const diario = (entrada: EntradaDeFiniquito, delGoce = fechas('2027-03-01', 17), conElMayor = false) =>
  diarioDelGoce({ entrada, fechas: delGoce, conElMayor });

const enQuetzales = ({ tramos }: ReturnType<typeof diario>) => tramos.map(({ diario: d, dias }) => [aEntero(d), dias]);

describe('el diario del goce', () => {
  it('jornal de Q896 por semana: Q129.42 × 17 = Q2,200.18, sin redondear el diario', () => {
    const calculado = diario(alCierre({ historial: enLaVentana(1_164_800) }));

    expect(enQuetzales(calculado)).toEqual([[12_942, 17]]);
    expect(calculado.total).toBe(220_018);
    expect(calculado.ventana).toEqual({ desde: '2026-09-12', hasta: '2026-12-11' });
  });

  it('por tarea, Σ Q11,700: Q130.00 × 17 = Q2,210.00', () => {
    expect(diario(alCierre({ historial: enLaVentana(1_170_000) })).total).toBe(221_000);
  });

  it('el promedio de Q124.00 sube al mínimo agrícola de Q126.36: Q2,148.12', () => {
    const conPiso = fechas('2027-03-01', 17, deCentavosEnteros(12_636));
    const calculado = diario(alCierre({ historial: enLaVentana(1_116_000) }), conPiso);

    expect(calculado.total).toBe(214_812);
    expect(calculado.tramos[0]?.subidoAlMinimo).toBe(true);
  });

  it('un goce que cruza el 1 de enero usa el mínimo de cada fecha: dos tramos', () => {
    const delGoce = [
      ...fechas('2026-12-30', 2, deCentavosEnteros(12_000)),
      ...fechas('2027-01-01', 3, deCentavosEnteros(12_636)),
    ];
    const calculado = diario(alCierre({ historial: enLaVentana(1_116_000) }), delGoce);

    expect(enQuetzales(calculado)).toEqual([
      [12_400, 2],
      [12_636, 3],
    ]);
  });

  it('a sueldo fijo nunca menos que su sueldo de esos días', () => {
    const calculado = diario(alCierre({ historial: enLaVentana(900_000), salarioMensualVigente: 420_000 }));

    expect(enQuetzales(calculado)).toEqual([[14_000, 17]]);
  });

  it('tras un aumento paga el promedio; con «el_mayor», lo pactado hoy', () => {
    const entrada = alCierre({ historial: enLaVentana(1_164_800), salarioPactado: { unidad: 'mes', monto: 450_000 } });

    expect(enQuetzales(diario(entrada))).toEqual([[12_942, 17]]);
    expect(enQuetzales(diario(entrada, fechas('2027-03-01', 17), true))).toEqual([[15_000, 17]]);
  });

  it('sin recibos ni saldo inicial vale el último salario ordinario y se dice', () => {
    const calculado = diario(alCierre({ historial: [], salarioPactado: { unidad: 'mes', monto: 420_000 } }));

    expect(calculado).toMatchObject({ sinHistorial: true, total: 238_000 });
  });
});

const SALDO: SaldoInicialDeFiniquito = {
  fechaDeCorte: '2026-12-31',
  diasDeVacacionesPendientes: '15.00',
  aguinaldoPagadoDelPeriodo: 0,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 0,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 0,
  ordinarioDesdeJul: 0,
  promedioDiarioDeVacaciones: 12_800,
};

describe('el primer goce de 2027, con la ventana anterior a Arrancar', () => {
  const entrada = entradaDeGoce({
    fechaDeFin: '2026-02-28',
    antiguedadDesde: '2025-03-01',
    historial: [{ desde: '2027-01-04', hasta: '2027-01-10', baseOrdinaria: 1, baseVacaciones: 1 }],
    saldoInicial: SALDO,
  });

  it('usa el promedio diario del saldo inicial', () => {
    expect(diario(entrada, fechas('2027-02-01', 17))).toMatchObject({ sinHistorial: false, total: 217_600 });
  });

  it('propone los días pendientes del saldo', () => {
    expect(saldoDeVacaciones({ ...entrada, fechaDeFin: '2027-02-01' })).toMatchObject({ num: 15n, den: 1n });
  });
});
