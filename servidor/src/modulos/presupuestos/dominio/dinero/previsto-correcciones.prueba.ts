/** Mover dos veces, varios rubros de la planilla, la cuota patronal y los meses sin declarar. */
import { describe, expect, it } from 'vitest';
import {
  aporte,
  compra,
  datosDeDinero,
  impuestosDe,
  marca,
  renglonDe,
  rubroDeDinero,
  venta,
} from '../../pruebas/dinero.js';
import { armarDineroPorMes, piezasPendientes } from './armar-dinero.js';

const ABONO = rubroDeDinero('abono');
const falta = (datos: ReturnType<typeof datosDeDinero>) =>
  piezasPendientes(datos).map(({ rubroId, mes, pendiente }) => [rubroId, mes.slice(0, 7), pendiente / 100]);

describe('mover dos veces', () => {
  const movido = (monto: number, mes: string) => ({
    ...marca('abono:2027-01', 'mover', monto),
    mesNuevo: `${mes}-01`,
  });
  const datos = (...seguimientos: ReturnType<typeof movido>[]) =>
    datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-01', 1000)],
      compras: [compra('2027-01', 600, 'abono')],
      seguimientos,
    });

  it('lo que ya se movió es lo que se vuelve a mover, sin duplicarse', () => {
    expect(falta(datos(movido(400, '2027-02'), movido(400, '2027-03')))).toEqual([['abono', '2027-03', 400]]);
  });

  it('mover solo una parte la segunda vez deja el resto donde estaba', () => {
    expect(falta(datos(movido(400, '2027-02'), movido(150, '2027-03')))).toEqual([
      ['abono', '2027-02', 250],
      ['abono', '2027-03', 150],
    ]);
  });
});

const planilla = (mes: string, devengado: number, patronal: number) => ({
  ...venta(mes, devengado),
  clase: 'planilla' as const,
  patronalCentavos: patronal * 100,
});

const dePlanilla = (id: string, orden = 1) => rubroDeDinero(id, { esDePlanilla: true, orden, conceptoIds: [] });

describe('la planilla', () => {
  const MESES = ['2027-01', '2027-02', '2027-03'];
  const conPlanillas = (monto: number) =>
    datosDeDinero({
      rubros: [dePlanilla('sueldos')],
      renglones: MESES.map((mes) => renglonDe('sueldos', mes, monto)),
      aportes: [aporte({ hechos: MESES.map((mes) => planilla(mes, 10000, 1267)) })],
    });

  it('la cuota patronal consume lo presupuestado con ella y nada se arrastra', () => {
    expect(falta(conPlanillas(11267))).toEqual([]);
  });

  it('si solo se presupuestó el devengado, la patronal no toca lo atrasado de otros meses', () => {
    const datos = datosDeDinero({
      rubros: [dePlanilla('sueldos')],
      renglones: [renglonDe('sueldos', '2027-01', 3000), renglonDe('sueldos', '2027-02', 10000)],
      aportes: [aporte({ hechos: [planilla('2027-02', 10000, 1267)] })],
    });

    expect(falta(datos)).toEqual([['sueldos', '2027-01', 3000]]);
  });

  it('jornales y sueldos en rubros aparte se consumen en conjunto', () => {
    const datos = datosDeDinero({
      rubros: [dePlanilla('jornales'), dePlanilla('sueldos', 2)],
      renglones: [renglonDe('jornales', '2027-05', 10000), renglonDe('sueldos', '2027-05', 5000)],
      aportes: [aporte({ hechos: [planilla('2027-05', 15000, 0)] })],
    });

    expect(falta(datos)).toEqual([]);
  });
});

describe('meses sin declarar', () => {
  const febrero = (ventas: ReturnType<typeof venta>[], credito: [string, number][] = []) =>
    armarDineroPorMes(
      datosDeDinero({
        hoy: '2027-02-10',
        meses: 2,
        impuestos: { ...impuestosDe('general'), primerMesSinDeclarar: '2026-12-01' },
        aportes: [aporte({ hechos: ventas })],
        creditoPorMes: new Map(credito),
      }),
    );

  it('lo vencido sale en el mes actual, junto con lo del mes anterior', () => {
    const dinero = febrero([venta('2026-12', 25000, 3000), venta('2027-01', 10000, 1200)]);

    expect(dinero.meses[0]!.impuestos).toMatchObject([{ clase: 'iva', monto: '4200.00', calculado: '4200.00' }]);
    expect(dinero.avisos).toContain('meses_sin_declarar');
  });

  it('el crédito de un mes intermedio pasa al siguiente', () => {
    const dinero = febrero([venta('2027-01', 16667, 2000)], [['2026-12-01', 500_000]]);

    expect(dinero.meses[0]!.impuestos).toEqual([]);
    expect(dinero.meses[1]!.impuestos).toEqual([]);
  });
});
