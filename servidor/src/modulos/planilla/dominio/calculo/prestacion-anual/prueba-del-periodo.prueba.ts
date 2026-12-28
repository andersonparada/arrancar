import { describe, expect, it } from 'vitest';
import type { EntradaDeFiniquito } from '../finiquito/tipos.js';
import { recibo, SALDO_AL_CIERRE_DE_2026 } from '../finiquito/suspension-en-el-promedio.soporte.js';
import { hayPruebaDelPeriodo, parteSinPagos, sePuedeCalcularElPeriodo } from './prueba-del-periodo.js';

const entrada = (cambios: Partial<EntradaDeFiniquito> = {}) =>
  ({ historial: [], antiguedadDesde: '2020-01-01', ...cambios }) as unknown as EntradaDeFiniquito;

const INICIO = '2026-07-01';
const conSaldo = (primerRecibo: string) =>
  entrada({ saldoInicial: SALDO_AL_CIERRE_DE_2026, historial: [recibo(primerRecibo, '2027-06-30', 100)] });

const loPagadoCubreElPeriodo = (datos: EntradaDeFiniquito, inicio: string) => parteSinPagos(datos, inicio) === null;

describe('lo pagado desde el comienzo del período', () => {
  it('dice la parte que falta: desde el corte del saldo hasta el primer recibo, o hasta el fin', () => {
    expect(parteSinPagos(conSaldo('2027-03-01'), INICIO)).toEqual({ desde: '2027-01-01', hasta: '2027-02-28' });
    const sinRecibos = entrada({ saldoInicial: SALDO_AL_CIERRE_DE_2026 });

    expect(parteSinPagos(sinRecibos, INICIO)).toEqual({ desde: '2027-01-01', hasta: '2027-06-30' });
  });

  it('con lo ordinario en el saldo, los recibos siguen desde el día después del corte', () => {
    expect(loPagadoCubreElPeriodo(conSaldo('2027-01-01'), INICIO)).toBe(true);
    expect(loPagadoCubreElPeriodo(conSaldo('2027-03-01'), INICIO)).toBe(false);
  });

  it('sin saldo, el primer recibo empieza con el período o con la antigüedad', () => {
    const desde = (fecha: string, antiguedadDesde?: string) =>
      entrada({ historial: [recibo(fecha, '2027-06-30', 100)], ...(antiguedadDesde && { antiguedadDesde }) });

    expect(loPagadoCubreElPeriodo(desde('2026-06-29'), INICIO)).toBe(true);
    expect(loPagadoCubreElPeriodo(desde('2027-01-04'), INICIO)).toBe(false);
    expect(loPagadoCubreElPeriodo(desde('2027-01-04', '2027-01-04'), INICIO)).toBe(true);
  });
});

describe('qué prueba que hay del período', () => {
  it('basta un recibo que solo toque uno de sus bordes', () => {
    const con = (desde: string, hasta: string) => entrada({ historial: [recibo(desde, hasta, 100)] });

    expect(hayPruebaDelPeriodo(con('2026-06-29', '2026-07-01'), INICIO)).toBe(true);
    expect(hayPruebaDelPeriodo(con('2027-06-30', '2027-07-04'), INICIO)).toBe(true);
    expect(hayPruebaDelPeriodo(con('2026-06-22', '2026-06-30'), INICIO)).toBe(false);
    expect(hayPruebaDelPeriodo(con('2027-07-01', '2027-07-04'), INICIO)).toBe(false);
  });
});

describe('qué períodos se calculan', () => {
  const periodo = { inicio: '2024-07-01', inicioDeLaEmpresa: null, referencia: '2027-07-09' };

  it('uno viejo solo con recibos de él', () => {
    expect(sePuedeCalcularElPeriodo(entrada(), periodo)).toBe(false);
    const conRecibos = entrada({ historial: [recibo('2025-01-06', '2025-01-12', 100)] });
    expect(sePuedeCalcularElPeriodo(conRecibos, periodo)).toBe(true);
  });

  it('el último cerrado sí, salvo que la empresa empezara después y el saldo no lo declare', () => {
    const ultimo = { ...periodo, inicio: INICIO };
    const anterior = { ...periodo, inicio: '2025-07-01', inicioDeLaEmpresa: '2027-01-01', referencia: '2027-02-15' };

    expect(sePuedeCalcularElPeriodo(entrada(), ultimo)).toBe(true);
    expect(sePuedeCalcularElPeriodo(entrada(), anterior)).toBe(false);
    expect(sePuedeCalcularElPeriodo(entrada({ saldoInicial: SALDO_AL_CIERRE_DE_2026 }), anterior)).toBe(true);
  });
});
