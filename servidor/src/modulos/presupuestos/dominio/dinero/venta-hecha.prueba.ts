/**
 * Qué impuesto paga una venta prevista cuando deja de estar pendiente: una prueba por fila de la tabla del diseño
 * (§10, «Impuesto de la venta prevista»). Hoy es 10 de mayo de 2027 y hay Q100,000 de ventas previstas en mayo.
 */
import { describe, expect, it } from 'vitest';
import type { DineroDirecto, HechoDeDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import {
  alInicioDe,
  aporte,
  datosDeDinero,
  impuestosDe,
  marca,
  q,
  renglonDe,
  rubroDeDinero,
  venta,
} from '../../pruebas/dinero.js';
import { armarDineroPorMes, piezasPendientes } from './armar-dinero.js';
import type { DatosDelDinero, EnlacesContables } from './entrada.js';

const VENTAS = rubroDeDinero('ventas', { mide: 'ingreso', pagaIva: true, cuentaIds: ['cuenta-de-ventas'] });
const INTERESES = rubroDeDinero('intereses', { mide: 'ingreso', orden: 2, cuentaIds: ['cuenta-de-intereses'] });
const PREVISTA = renglonDe('ventas', '2027-05', 100_000);
const INTERES_PREVISTO = renglonDe('intereses', '2027-05', 1000);
const JULIO = renglonDe('ventas', '2027-07', 100_000);
const ENLACES: EnlacesContables = {
  cuentaDeConceptoBancario: new Map([
    ['cobro', 'cuenta-de-ventas'],
    ['intereses', 'cuenta-de-intereses'],
    ['venta-de-leche', 'cuenta-de-ventas'],
  ]),
  cuentaDeConceptoDeGasto: new Map(),
  cuentasDeIngreso: new Set(['cuenta-de-ventas', 'cuenta-de-intereses']),
};

const recibido = (id: string, monto: number, mes = '2027-05') => ({
  ...{ id, registradoEn: alInicioDe(mes), mes: `${mes}-01` },
  centavos: q(monto),
});
const deposito = (monto: number, concepto = 'cobro'): DineroDirecto => ({
  ...recibido(`deposito-${concepto}`, monto),
  clase: 'cobro_bancario',
  conceptoBancarioId: concepto,
  esCobroDeClientes: concepto === 'cobro',
  esInteresOCargo: concepto === 'intereses',
});
const anticipo = (monto: number): DineroDirecto => ({ ...recibido('anticipo', monto), clase: 'anticipo' });
const yaSeHizo = (monto: number, renglon = PREVISTA) => marca(renglon.id, 'ya_se_hizo', monto);

interface Caso extends Partial<DatosDelDinero> {
  regimen?: string;
  directos?: DineroDirecto[];
  hechos?: HechoDeDinero[];
}

const empresa = ({ regimen = 'general', directos = [], hechos = [], ...extra }: Caso) =>
  datosDeDinero({
    rubros: [VENTAS],
    renglones: [PREVISTA],
    aportes: [aporte({ directos, hechos })],
    impuestos: impuestosDe(regimen),
    ...extra,
  });
const impuestos = (caso: Caso) =>
  armarDineroPorMes(empresa(caso)).meses.flatMap((m) => m.impuestos.map((i) => [m.mes.slice(5, 7), i.monto]));
const entra = (caso: Caso) => armarDineroPorMes(empresa(caso)).meses.map((m) => m.entra);
const falta = (caso: Caso) =>
  Object.fromEntries(piezasPendientes(empresa(caso)).map((p) => [p.rubroId, p.pendiente / 100]));

/** El mismo caso en los tres regímenes: IVA general, 5 % del pequeño contribuyente e ICT. */
const enCadaRegimen = (caso: Caso) =>
  ['general', 'pequeno_contribuyente', 'primario_pecuario'].map((regimen) => impuestos({ ...caso, regimen }));
const LO_DE_LOS_CIEN_MIL = [[['06', '12000.00']], [['06', '5000.00']], [['06', '1500.00']]];

describe('fila 1: documento de venta', () => {
  it('paga lo del documento y lo previsto que consume no paga otra vez', () => {
    const facturada = { conVentas: true, hechos: [venta('2027-05', 100_000, 12_000)] };

    expect(impuestos(facturada)).toEqual([['06', '12000.00']]);
    expect(impuestos({ ...facturada, hechos: [venta('2027-05', 100_000)], regimen: 'pequeno_contribuyente' })).toEqual([
      ['06', '5000.00'],
    ]);
  });
});

describe('fila 2: anticipo sin aplicar', () => {
  const adelantado = { conVentas: true, directos: [anticipo(112_000)] };

  it('paga el IVA que trae adentro, sin volver a entrar como dinero', () => {
    expect(impuestos(adelantado)).toEqual([['06', '12000.00']]);
    expect(entra(adelantado)).toEqual(['0.00', '0.00', '0.00', '0.00']);
  });

  it.each([
    ['con renglones', [PREVISTA, INTERES_PREVISTO]],
    ['sin renglones', [PREVISTA]],
  ])('un rubro de ingreso sin IVA %s no le quita el impuesto', (_, renglones) => {
    const mezcla = { conVentas: true, rubros: [VENTAS, INTERESES], renglones, directos: [anticipo(112_000)] };

    expect(impuestos(mezcla)).toEqual([['06', '12000.00']]);
  });

  it('si ningún rubro de ingreso paga IVA, no lo paga', () => {
    expect(impuestos({ ...adelantado, rubros: [{ ...VENTAS, pagaIva: false }] })).toEqual([]);
  });
});

describe('fila 3: depósito de cobros a clientes', () => {
  it('sin módulo de ventas es la venta: paga en cada régimen', () => {
    expect(enCadaRegimen({ directos: [deposito(56_000)], renglones: [] })).toEqual([
      [['06', '6000.00']],
      [['06', '2800.00']],
      [['06', '840.00']],
    ]);
  });

  // En mayo entra lo que falta de la venta, con su IVA, y los intereses previstos si los hay.
  it.each([
    ['con renglones', [PREVISTA, INTERES_PREVISTO], '57000.00'],
    ['sin renglones', [PREVISTA], '56000.00'],
  ])('un rubro de ingreso sin IVA %s no le quita el impuesto', (_, renglones, enMayo) => {
    const caso = { rubros: [VENTAS, INTERESES], renglones, directos: [deposito(56_000)] };

    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
    expect(entra(caso)[0]).toBe(enMayo);
  });

  it('con módulo de ventas y sin Contabilidad no cuenta: la venta la dice su documento', () => {
    const caso = { conVentas: true, directos: [deposito(56_000)] };

    expect(falta(caso)).toEqual({ ventas: 100_000 });
    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
  });

  it('con módulo de ventas y con Contabilidad paga como venta si va a una cuenta de ingresos', () => {
    const caso = { conVentas: true, contabilidad: ENLACES, directos: [deposito(112_000)] };

    expect(falta(caso)).toEqual({});
    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
  });
});

describe('fila 3: un concepto propio fuera de «Cobros a clientes»', () => {
  const leche = { contabilidad: ENLACES, directos: [deposito(112_000, 'venta-de-leche')] };

  it('a la cuenta de un rubro que tributa es venta en cada régimen', () => {
    expect(enCadaRegimen(leche)).toEqual([[['06', '12000.00']], [['06', '5600.00']], [['06', '1680.00']]]);
    expect(falta(leche)).toEqual({});
  });

  it('paga aunque no haya nada previsto', () => {
    expect(impuestos({ ...leche, renglones: [] })).toEqual([['06', '12000.00']]);
  });

  it('en régimen general, a un rubro sin IVA no es venta, pero sí en pequeño contribuyente', () => {
    const exento = { ...leche, rubros: [{ ...VENTAS, pagaIva: false }] };

    expect(impuestos(exento)).toEqual([]);
    expect(impuestos({ ...exento, regimen: 'pequeno_contribuyente' })).toEqual([['06', '5600.00']]);
  });

  it('sin Contabilidad no se sabe que es venta', () => {
    expect(falta({ ...leche, contabilidad: null })).toEqual({ ventas: 100_000 });
  });
});

describe('fila 4: otro depósito (intereses, préstamo)', () => {
  const conIntereses = {
    contabilidad: ENLACES,
    rubros: [VENTAS, INTERESES],
    renglones: [PREVISTA, INTERES_PREVISTO],
    directos: [deposito(600, 'intereses')],
  };

  it.each([false, true])('los intereses no son venta: consumen solo su rubro sin IVA (módulo: %s)', (conVentas) => {
    const caso = { ...conIntereses, conVentas, parametros: { restoQueSeIgnora: 0, calcularImpuestos: true } };

    expect(falta(caso)).toEqual({ ventas: 100_000, intereses: 400 });
    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
  });

  it('aunque su rubro pague IVA, los intereses no son venta', () => {
    const gravado = { ...conIntereses, rubros: [VENTAS, { ...INTERESES, pagaIva: true }], renglones: [PREVISTA] };

    expect(impuestos(gravado)).toEqual([['06', '12000.00']]);
    expect(falta(gravado)).toEqual({ ventas: 100_000 });
  });

  it('no consumen un rubro que paga IVA, y sin Contabilidad no consumen nada', () => {
    const gravado = { ...conIntereses, rubros: [VENTAS, { ...INTERESES, pagaIva: true }] };

    expect(falta(gravado)).toEqual({ ventas: 100_000, intereses: 1000 });
    expect(falta({ ...conIntereses, contabilidad: null })).toEqual({ ventas: 100_000, intereses: 1000 });
  });
});

describe('fila 5: «Ya se hizo»', () => {
  it('sin módulo de ventas paga en cada régimen y no entra como dinero', () => {
    const caso = { seguimientos: [yaSeHizo(100_000)] };

    expect(enCadaRegimen(caso)).toEqual(LO_DE_LOS_CIEN_MIL);
    expect(entra(caso)).toEqual(['0.00', '0.00', '0.00', '0.00']);
  });

  it('con un depósito antes, paga por el depósito y por lo que la marca de verdad sacó', () => {
    const caso = { directos: [deposito(56_000)], seguimientos: [yaSeHizo(100_000)] };
    const enPequeno = { ...caso, regimen: 'pequeno_contribuyente' };

    expect(impuestos(enPequeno)).toEqual([['06', '5000.00']]);
    // En general el depósito trae el IVA adentro: consume 50,000 y la marca, los otros 50,000.
    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
  });

  const depositadoDespues = (monto: number) => ({ ...deposito(monto), registradoEn: '2027-05-12T00:00:00.000000Z' });

  it.each([
    ['cobrada, marcada y depositada después', PREVISTA, depositadoDespues(112_000)],
    ['depositada antes de su mes y marcada en él', JULIO, deposito(112_000)],
  ])('el depósito de esa misma venta (%s) paga una sola vez', (_, renglon, directo) => {
    const caso = { renglones: [renglon], seguimientos: [yaSeHizo(100_000, renglon)], directos: [directo] };

    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
    expect(falta(caso)).toEqual({});
  });

  it.each([
    ['pequeno_contribuyente', '5000.00'],
    ['primario_pecuario', '1500.00'],
  ])('y en %s también paga una sola vez', (regimen, monto) => {
    const caso = { regimen, seguimientos: [yaSeHizo(100_000)], directos: [deposito(100_000)] };

    expect(impuestos(caso)).toEqual([['06', monto]]);
  });

  it('el depósito de una parte descuenta solo esa parte de lo marcado', () => {
    const caso = { seguimientos: [yaSeHizo(100_000)], directos: [depositadoDespues(56_000)] };

    expect(impuestos(caso)).toEqual([['06', '12000.00']]);
  });

  it('de un rubro sin IVA no paga IVA, pero sí el 5 % del pequeño contribuyente', () => {
    const exento = { rubros: [{ ...VENTAS, pagaIva: false }], seguimientos: [yaSeHizo(100_000)] };

    expect(impuestos(exento)).toEqual([]);
    expect(impuestos({ ...exento, regimen: 'pequeno_contribuyente' })).toEqual([['06', '5000.00']]);
  });

  it('lo de un mes posterior se hizo al marcarlo: paga por el mes de la marca', () => {
    expect(impuestos({ renglones: [JULIO], seguimientos: [yaSeHizo(100_000, JULIO)] })).toEqual([['06', '12000.00']]);
  });

  it('con módulo de ventas no paga: paga el documento', () => {
    expect(impuestos({ conVentas: true, seguimientos: [yaSeHizo(100_000)] })).toEqual([]);
  });
});

describe('fila 6: mover', () => {
  it.each([false, true])('sigue pendiente y paga por el mes nuevo (módulo de ventas: %s)', (conVentas) => {
    const movida = { ...marca(PREVISTA.id, 'mover', 100_000), mesNuevo: '2027-07-01' };

    expect(impuestos({ conVentas, seguimientos: [movida] })).toEqual([['08', '12000.00']]);
  });
});

describe('fila 7: quitar', () => {
  it.each([false, true])('la venta no ocurrió: no paga (módulo de ventas: %s)', (conVentas) => {
    const caso = { conVentas, seguimientos: [marca(PREVISTA.id, 'quitar', 100_000)] };

    expect(enCadaRegimen(caso)).toEqual([[], [], []]);
  });
});
