/** Lo que se paga o cobra sin documento, las notas y los anticipos, sin contar dos veces. */
import { describe, expect, it } from 'vitest';
import type { DineroDirecto } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import {
  alInicioDe,
  aporte,
  compra,
  datosDeDinero,
  impuestosDe,
  q,
  renglonDe,
  rubroDeDinero,
  venta,
} from '../../pruebas/dinero.js';
import { armarDineroPorMes, piezasPendientes } from './armar-dinero.js';
import type { DatosDelDinero, EnlacesContables } from './entrada.js';

const LUZ = rubroDeDinero('luz', { conceptoIds: ['concepto-de-luz'], cuentaIds: ['cuenta-de-luz'] });
const VENTAS = rubroDeDinero('ventas', { mide: 'ingreso' });
const ENLACES: EnlacesContables = {
  cuentaDeConceptoBancario: new Map([
    ['pago-de-luz', 'cuenta-de-luz'],
    ['deposito', 'cuenta-de-ventas'],
    ['abono-a-proveedor', 'cuenta-de-proveedores'],
  ]),
  cuentaDeConceptoDeGasto: new Map(),
  cuentasDeIngreso: new Set(['cuenta-de-ventas']),
};

const base = (id: string, monto: number, mes = '2027-05') => ({
  id,
  registradoEn: alInicioDe(mes),
  mes: `${mes}-01`,
  centavos: q(monto),
});
const pagoBancario = (concepto: string, monto: number): DineroDirecto => ({
  ...base(concepto, monto),
  clase: 'pago_bancario',
  conceptoBancarioId: concepto,
});
const cobro = (concepto: string, monto: number, esCobroDeClientes = true): DineroDirecto => ({
  ...base(`cobro-${concepto}`, monto),
  clase: 'cobro_bancario',
  conceptoBancarioId: concepto,
  esCobroDeClientes,
  esInteresOCargo: false,
});
const anticipo = (monto: number, mes = '2027-05'): DineroDirecto => ({
  ...base('anticipo', monto, mes),
  clase: 'anticipo',
});

const datos = (directos: DineroDirecto[], extra: Partial<DatosDelDinero> = {}) =>
  datosDeDinero({
    rubros: [LUZ, VENTAS],
    renglones: [renglonDe('luz', '2027-05', 500), renglonDe('ventas', '2027-05', 1000)],
    aportes: [aporte({ directos })],
    ...extra,
  });
const falta = (entrada: DatosDelDinero) =>
  Object.fromEntries(piezasPendientes(entrada).map((p) => [`${p.rubroId} ${p.mes.slice(5, 7)}`, p.pendiente / 100]));

describe('lo pagado o cobrado sin documento', () => {
  it('un vale de caja chica consume por su concepto, con o sin Contabilidad', () => {
    const vale: DineroDirecto = { ...base('vale', 200), clase: 'gasto', conceptoDeGastoId: 'concepto-de-luz' };

    expect(falta(datos([vale]))).toEqual({ 'luz 05': 300, 'ventas 05': 1000 });
  });

  it('un cheque suelto consume por la cuenta de su concepto; a una cuenta de balance, no', () => {
    const cheques = [pagoBancario('pago-de-luz', 200), pagoBancario('abono-a-proveedor', 100)];

    expect(falta(datos(cheques, { contabilidad: ENLACES }))).toEqual({ 'luz 05': 300, 'ventas 05': 1000 });
    expect(falta(datos(cheques))).toEqual({ 'luz 05': 500, 'ventas 05': 1000 });
  });

  it('un depósito es ingreso si va a una cuenta de ingresos', () => {
    const depositos = [cobro('deposito', 400), cobro('prestamo', 300, false)];

    expect(falta(datos(depositos, { contabilidad: ENLACES, conVentas: true }))['ventas 05']).toBe(600);
  });

  it('sin Contabilidad, solo si ningún módulo registra ventas y el concepto es de cobros', () => {
    const depositos = [cobro('deposito', 400), cobro('prestamo', 300, false)];

    expect(falta(datos(depositos))['ventas 05']).toBe(600);
    expect(falta(datos(depositos, { conVentas: true }))['ventas 05']).toBe(1000);
  });
});

describe('anticipos de clientes sin aplicar', () => {
  const futuro = { renglones: [renglonDe('ventas', '2027-07', 1000)] };

  it('ya está en el dinero de hoy: consume la venta prevista aunque sea de un mes posterior', () => {
    expect(falta(datos([anticipo(400)], futuro))).toEqual({ 'ventas 07': 600 });
  });

  it('al aplicarse a la venta no se cuenta otra vez', () => {
    const aplicado = datos([], { ...futuro, aportes: [aporte({ hechos: [venta('2027-07', 400)] })] });

    expect(falta(aplicado)).toEqual({ 'ventas 07': 600 });
  });

  it('en régimen general se compara sin IVA cuando las ventas previstas lo pagan', () => {
    const conIva = {
      ...futuro,
      rubros: [rubroDeDinero('ventas', { mide: 'ingreso', pagaIva: true })],
      impuestos: impuestosDe('general'),
    };

    expect(falta(datos([anticipo(448)], conIva))).toEqual({ 'ventas 07': 600 });
  });
});

describe('el anticipo sin aplicar sigue pagando el impuesto de su venta', () => {
  const ventas = rubroDeDinero('ventas', { mide: 'ingreso', pagaIva: true });
  const conRegimen = (iva: string, directos: DineroDirecto[], hechos: ReturnType<typeof venta>[] = []) =>
    datosDeDinero({
      rubros: [ventas],
      renglones: [renglonDe('ventas', '2027-07', 100_000)],
      aportes: [aporte({ directos, hechos })],
      impuestos: impuestosDe(iva),
    });
  const impuestos = (entrada: DatosDelDinero) =>
    armarDineroPorMes(entrada).meses.flatMap((m) => m.impuestos.map((i) => [m.mes.slice(5, 7), i.monto]));

  it('régimen general: el IVA de la venta completa, y el anticipo no vuelve a entrar como dinero', () => {
    const entrada = conRegimen('general', [anticipo(56_000, '2027-07')]);

    expect(impuestos(entrada)).toEqual([['08', '12000.00']]);
    expect(armarDineroPorMes(entrada).meses.map((m) => m.entra)).toEqual(['0.00', '0.00', '56000.00', '0.00']);
  });

  it('pequeño contribuyente: el 5 % también sobre lo adelantado', () => {
    expect(impuestos(conRegimen('pequeno_contribuyente', [anticipo(56_000, '2027-07')]))).toEqual([['08', '5000.00']]);
  });

  it('con la entrega ya pasada, se paga por el mes actual', () => {
    expect(impuestos(conRegimen('general', [anticipo(56_000, '2027-03')]))).toEqual([
      ['06', '6000.00'],
      ['08', '6000.00'],
    ]);
  });

  it('al aplicarse a la factura, el impuesto no se repite', () => {
    const facturado = conRegimen('general', [], [venta('2027-07', 100_000, 12_000)]);

    expect(impuestos(facturado)).toEqual([['08', '12000.00']]);
  });
});

describe('el depósito que es ingreso sigue pagando el impuesto de su venta', () => {
  const conRegimen = (iva: string, deposito: DineroDirecto) =>
    datosDeDinero({
      rubros: [rubroDeDinero('ventas', { mide: 'ingreso', pagaIva: iva === 'general' })],
      renglones: [renglonDe('ventas', '2027-05', 100_000)],
      aportes: [aporte({ directos: [deposito] })],
      impuestos: impuestosDe(iva),
    });
  const impuestos = (entrada: DatosDelDinero) =>
    armarDineroPorMes(entrada).meses.flatMap((m) => m.impuestos.map((i) => [m.mes.slice(5, 7), i.monto]));
  const entra = (entrada: DatosDelDinero) => armarDineroPorMes(entrada).meses.map((m) => m.entra);

  it('régimen general: consume sin IVA, paga el de la venta completa y no vuelve a entrar como dinero', () => {
    const entrada = conRegimen('general', cobro('deposito', 56_000));

    expect(falta(entrada)).toEqual({ 'ventas 05': 50_000 });
    expect(impuestos(entrada)).toEqual([['06', '12000.00']]);
    expect(entra(entrada)).toEqual(['56000.00', '0.00', '0.00', '0.00']);
  });

  it('pequeño contribuyente: el 5 % también sobre lo depositado', () => {
    expect(impuestos(conRegimen('pequeno_contribuyente', cobro('deposito', 56_000)))).toEqual([['06', '5000.00']]);
  });

  it('el del mes anterior sin declarar paga por su propio mes', () => {
    const deAbril: DineroDirecto = { ...cobro('deposito', 56_000), mes: '2027-04-01' };

    expect(impuestos(conRegimen('pequeno_contribuyente', deAbril))).toEqual([
      ['05', '2800.00'],
      ['06', '5000.00'],
    ]);
  });

  it('el que no es ingreso no paga impuesto', () => {
    const prestamo = cobro('prestamo', 56_000, false);

    expect(impuestos(conRegimen('pequeno_contribuyente', prestamo))).toEqual([['06', '5000.00']]);
  });
});

describe('notas', () => {
  const RENGLONES = [renglonDe('luz', '2027-04', 500), renglonDe('luz', '2027-05', 500)];
  const factura = { ...compra('2027-04', 500, 'concepto-de-luz'), documentoId: 'factura' };
  const nota = (monto: number, corrigeId: string | null) => ({
    ...compra('2027-05', -monto, 'concepto-de-luz'),
    corrigeId,
  });

  it('rebaja lo que consumió su documento, aunque sea de otro mes', () => {
    const entrada = datos([], { renglones: RENGLONES, compras: [factura, nota(200, 'factura')] });

    expect(falta(entrada)).toEqual({ 'luz 04': 200, 'luz 05': 500 });
  });

  it('sin su documento, rebaja lo de su mes; si no hay de dónde, no cambia nada', () => {
    const delMes = { ...compra('2027-05', 500, 'concepto-de-luz'), documentoId: 'otra' };

    expect(falta(datos([], { renglones: RENGLONES, compras: [delMes, nota(200, null)] }))).toEqual({
      'luz 04': 500,
      'luz 05': 200,
    });
    expect(falta(datos([], { renglones: RENGLONES, compras: [factura, nota(200, null)] }))).toEqual({ 'luz 05': 500 });
  });
});

describe('compras para guardar en bodega sin Inventarios', () => {
  const bodega = rubroDeDinero('abono', { mide: 'compra', conceptoIds: ['abono'] });
  const sinMarca = { ...compra('2027-05', 400, 'abono'), medidas: ['gasto' as const], sinMarcas: true };
  const con = (conInventarios: boolean) =>
    datosDeDinero({
      rubros: [bodega],
      renglones: [renglonDe('abono', '2027-05', 1000)],
      compras: [sinMarca],
      conInventarios,
    });

  it('la compra corriente consume lo previsto; con Inventarios manda la marca de la línea', () => {
    expect(falta(con(false))).toEqual({ 'abono 05': 600 });
    expect(falta(con(true))).toEqual({ 'abono 05': 1000 });
  });
});
