/**
 * Con varias marcas «Ya se hizo» y depósitos de distintos meses, cada depósito solo paga por una venta cercana. Hoy es
 * 10 de mayo de 2027, sin módulo de ventas y en régimen general.
 */
import { describe, expect, it } from 'vitest';
import type { DineroDirecto } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { aporte, datosDeDinero, impuestosDe, marca, q, renglonDe, rubroDeDinero } from '../../pruebas/dinero.js';
import { armarDineroPorMes } from './armar-dinero.js';
import type { RenglonPrevisto } from './previsto.js';

const VENTAS = rubroDeDinero('ventas', { mide: 'ingreso', pagaIva: true });
const EXENTO = rubroDeDinero('intereses', { mide: 'ingreso', orden: 2 });
const ventaDe = (mes: string) => renglonDe('ventas', mes, 100_000);
const MAYO = ventaDe('2027-05');
const ABRIL = ventaDe('2027-04');

/** Un cobro a clientes; registrado después de las marcas si no se dice otra cosa. */
const deposito = (monto: number, mes = '2027-05', registradoEn = '2027-05-12T00:00:00.000000Z'): DineroDirecto => ({
  id: `deposito-${mes}`,
  registradoEn,
  mes: `${mes}-01`,
  centavos: q(monto),
  clase: 'cobro_bancario',
  conceptoBancarioId: 'cobro',
  esCobroDeClientes: true,
  esInteresOCargo: false,
});

/** Todo lo previsto se marca «Ya se hizo», en el orden en que llega. */
function impuestos(renglones: RenglonPrevisto[], directo: DineroDirecto) {
  const datos = datosDeDinero({
    rubros: [VENTAS, EXENTO],
    renglones,
    seguimientos: renglones.map((renglon) => marca(renglon.id, 'ya_se_hizo', renglon.centavos / 100)),
    aportes: [aporte({ directos: [directo] })],
    impuestos: impuestosDe('general'),
  });
  return armarDineroPorMes(datos).meses.flatMap((m) => m.impuestos.map((i) => [m.mes.slice(5, 7), i.monto]));
}

describe('depósitos y ventas marcadas «Ya se hizo»', () => {
  it('una marca vieja sin depositar no le quita el depósito a la venta del mes', () => {
    expect(impuestos([ventaDe('2027-01'), MAYO], deposito(112_000))).toEqual([['06', '12000.00']]);
  });

  it('el depósito es primero de la marca de su mes y la del mes anterior sigue pagando', () => {
    expect(impuestos([ABRIL, MAYO], deposito(112_000))).toEqual([
      ['05', '12000.00'],
      ['06', '12000.00'],
    ]);
  });

  it('lo depositado el mes siguiente al de la venta paga una sola vez', () => {
    expect(impuestos([ABRIL], deposito(112_000))).toEqual([['06', '12000.00']]);
  });

  it.each(['2027-01', '2027-03'])('lo vendido de más en %s no le quita impuesto a la venta de mayo', (mes) => {
    const deMas = deposito(134_400, mes, `${mes}-02T00:00:00.000000Z`);

    expect(impuestos([ventaDe(mes), MAYO], deMas).filter(([pago]) => pago === '06')).toEqual([['06', '12000.00']]);
  });

  it('el depósito es antes de la marca vecina que lleva IVA que de la exenta de su mes', () => {
    const exenta = renglonDe('intereses', '2027-05', 1000);

    expect(impuestos([exenta, ABRIL], deposito(112_000))).toEqual([['06', '12000.00']]);
  });
});
