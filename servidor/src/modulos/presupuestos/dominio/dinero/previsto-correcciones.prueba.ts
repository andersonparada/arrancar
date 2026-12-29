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
  const movido = (monto: number, mes: string, desde = '2027-01') => ({
    ...marca('abono:2027-01', 'mover', monto),
    mesOrigen: `${desde}-01`,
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
    expect(falta(datos(movido(400, '2027-02'), movido(400, '2027-03', '2027-02')))).toEqual([
      ['abono', '2027-03', 400],
    ]);
  });

  it('mover solo una parte la segunda vez deja el resto donde estaba', () => {
    expect(falta(datos(movido(400, '2027-02'), movido(150, '2027-03', '2027-02')))).toEqual([
      ['abono', '2027-02', 250],
      ['abono', '2027-03', 150],
    ]);
  });
});

describe('un renglón repartido en dos meses', () => {
  const INGRESO = rubroDeDinero('ventas', { mide: 'ingreso' });
  const movido = (renglonId: string, monto: number, mes: string) => ({
    ...marca(renglonId, 'mover', monto),
    mesNuevo: `${mes}-01`,
  });
  const ingreso = (parte: number, resto: number, llegado: number[] = []) =>
    datosDeDinero({
      rubros: [INGRESO],
      renglones: [renglonDe('ventas', '2027-01', 20000)],
      aportes: [aporte({ hechos: llegado.map((monto) => venta('2027-02', monto)) })],
      seguimientos: [movido('ventas:2027-01', parte, '2027-03'), movido('ventas:2027-01', resto, '2027-02')],
    });

  it('responder por lo que sigue en el mes original no toca lo movido (ingreso)', () => {
    expect(falta(ingreso(5000, 15000))).toEqual([
      ['ventas', '2027-03', 5000],
      ['ventas', '2027-02', 15000],
    ]);
  });

  it('responder por el resto no toca lo movido (gasto)', () => {
    const datos = datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-04', 3000)],
      seguimientos: [movido('abono:2027-04', 1000, '2027-07'), movido('abono:2027-04', 2000, '2027-05')],
    });

    expect(falta(datos)).toEqual([
      ['abono', '2027-07', 1000],
      ['abono', '2027-05', 2000],
    ]);
  });

  it('lo que ya había llegado al mover no consume lo movido a ese mismo mes', () => {
    const datos = datosDeDinero({
      rubros: [INGRESO],
      renglones: [renglonDe('ventas', '2027-01', 20000)],
      aportes: [aporte({ hechos: [venta('2027-02', 12000)] })],
      seguimientos: [movido('ventas:2027-01', 8000, '2027-02')],
    });

    expect(falta(datos)).toEqual([['ventas', '2027-02', 8000]]);
  });

  it('tampoco cuando ese mes tiene además su propio renglón', () => {
    const datos = datosDeDinero({
      rubros: [INGRESO],
      renglones: [renglonDe('ventas', '2027-01', 20000), renglonDe('ventas', '2027-02', 1000)],
      aportes: [aporte({ hechos: [venta('2027-02', 13000)] })],
      seguimientos: [movido('ventas:2027-01', 8000, '2027-02')],
    });

    expect(falta(datos)).toEqual([['ventas', '2027-02', 8000]]);
  });

  it('lo que llega después consume lo movido cuando del mes original ya no queda', () => {
    const datos = datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-06', 1000)],
      compras: [{ ...compra('2027-05', 1000, 'abono'), registradoEn: '2027-05-20T00:00:00.000000Z' }],
      seguimientos: [movido('abono:2027-06', 1000, '2027-05')],
    });

    expect(falta(datos)).toEqual([]);
  });

  it('«Ya se hizo» saca lo del mes que se señala', () => {
    const datos = datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-04', 3000)],
      seguimientos: [
        movido('abono:2027-04', 1000, '2027-07'),
        { ...marca('abono:2027-04', 'ya_se_hizo', 1000), mesOrigen: '2027-07-01' },
      ],
    });

    expect(falta(datos)).toEqual([['abono', '2027-04', 2000]]);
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
