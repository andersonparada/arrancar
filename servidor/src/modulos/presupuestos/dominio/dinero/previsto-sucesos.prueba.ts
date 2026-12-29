/** Lo previsto se consume en el orden en que se registraron los hechos y las marcas. Cada caso, con su cifra. */
import { describe, expect, it } from 'vitest';
import { aporte, compra, datosDeDinero, marca, renglonDe, rubroDeDinero, venta } from '../../pruebas/dinero.js';
import { piezasPendientes } from './armar-dinero.js';
import type { DatosDelDinero } from './entrada.js';
import type { AccionDeSeguimiento } from './seguimiento.js';

const ABONO = rubroDeDinero('abono');
const VENTAS = rubroDeDinero('ventas', { mide: 'ingreso' });

const falta = (datos: DatosDelDinero) =>
  piezasPendientes(datos)
    .map(({ rubroId, mes, pendiente }) => [rubroId, mes.slice(0, 7), pendiente / 100])
    .sort();

/** Registrado el día dado de mayo de 2027. */
const el = (dia: number) => `2027-05-${String(dia).padStart(2, '0')}T00:00:00.000000Z`;

interface Dicho {
  renglon: string;
  accion: AccionDeSeguimiento;
  monto: number;
  dia: number;
  a?: string;
  de?: string;
}

const dicho = ({ renglon, accion, monto, dia, a, de }: Dicho) => ({
  ...marca(renglon, accion, monto),
  registradoEn: el(dia),
  mesNuevo: a ? `${a}-01` : null,
  ...(de ? { mesOrigen: `${de}-01` } : {}),
});

const gasto = (mes: string, monto: number, dia: number) => ({
  ...compra(mes, monto, 'abono'),
  registradoEn: el(dia),
});
const vendido = (mes: string, monto: number, dia: number) => ({ ...venta(mes, monto), registradoEn: el(dia) });
const ventasDe = (...hechos: ReturnType<typeof venta>[]) => [aporte({ hechos })];

describe('una parte se mueve y el resto se quita, ya se hizo o queda sin responder', () => {
  const octubre = { renglon: 'ventas:2027-10', dia: 10 };
  const ingreso = (seguimientos: Dicho[]) =>
    datosDeDinero({
      rubros: [VENTAS],
      renglones: [renglonDe('ventas', '2027-10', 16000)],
      seguimientos: seguimientos.map(dicho),
      aportes: ventasDe(vendido('2027-11', 10000, 20)),
    });

  it('ingreso: se confirman 10,000 y se quitan 6,000; al llegar no se espera nada más', () => {
    const marcas: Dicho[] = [
      { ...octubre, accion: 'mover', monto: 10000, a: '2027-11' },
      { ...octubre, accion: 'quitar', monto: 6000, dia: 11 },
    ];

    expect(falta(ingreso(marcas))).toEqual([]);
  });

  it('ingreso: lo que no se confirmó sigue en su mes, sin sumar', () => {
    const marcas: Dicho[] = [{ ...octubre, accion: 'mover', monto: 10000, a: '2027-11' }];

    expect(falta(ingreso(marcas))).toEqual([['ventas', '2027-10', 6000]]);
  });

  it('gasto: 1,000 ya se hicieron y 2,000 se mueven; la factura los cubre', () => {
    const abril = { renglon: 'abono:2027-04', dia: 10 };
    const datos = datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-04', 3000)],
      seguimientos: [
        dicho({ ...abril, accion: 'ya_se_hizo', monto: 1000 }),
        dicho({ ...abril, accion: 'mover', monto: 2000, a: '2027-06', dia: 11 }),
      ],
      compras: [gasto('2027-06', 2000, 20)],
    });

    expect(falta(datos)).toEqual([]);
  });

  it('dos rubros atrasados: quitar el tabaco y esperar la milpa deja la milpa completa', () => {
    const tabaco = rubroDeDinero('tabaco', { mide: 'ingreso' });
    const milpa = rubroDeDinero('milpa', { mide: 'ingreso', orden: 2 });
    const datos = datosDeDinero({
      rubros: [tabaco, milpa],
      renglones: [renglonDe('tabaco', '2027-10', 100000), renglonDe('milpa', '2027-11', 20000)],
      aportes: ventasDe(vendido('2027-12', 30000, 5)),
      seguimientos: [
        dicho({ renglon: 'tabaco:2027-10', accion: 'quitar', monto: 70000, dia: 10 }),
        dicho({ renglon: 'milpa:2027-11', accion: 'mover', monto: 20000, a: '2027-12', dia: 11 }),
      ],
    });

    expect(falta(datos)).toEqual([['milpa', '2027-12', 20000]]);
  });
});

describe('mover no cambia el reparto de lo que ya se había contado', () => {
  const maiz = rubroDeDinero('maiz', { mide: 'ingreso' });
  const queso = rubroDeDinero('queso', { mide: 'ingreso', orden: 2 });

  it('A. dos rubros: lo que falta es el queso y se mueve el queso', () => {
    const datos = datosDeDinero({
      rubros: [maiz, queso],
      renglones: [renglonDe('maiz', '2027-01', 10000), renglonDe('queso', '2027-01', 5000)],
      aportes: ventasDe(vendido('2027-02', 10000, 5)),
      seguimientos: [dicho({ renglon: 'queso:2027-01', accion: 'mover', monto: 5000, a: '2027-02', dia: 10 })],
    });

    expect(falta(datos)).toEqual([['queso', '2027-02', 5000]]);
  });

  it('B. un renglón por mes: falta febrero y al moverlo no reaparece enero', () => {
    const datos = datosDeDinero({
      rubros: [VENTAS],
      renglones: [
        renglonDe('ventas', '2027-01', 5000),
        renglonDe('ventas', '2027-02', 5000),
        renglonDe('ventas', '2027-03', 10000),
      ],
      aportes: ventasDe(vendido('2027-03', 15000, 5)),
      seguimientos: [dicho({ renglon: 'ventas:2027-02', accion: 'mover', monto: 5000, a: '2027-03', dia: 10 })],
    });

    expect(falta(datos)).toEqual([['ventas', '2027-03', 5000]]);
  });

  it('C. gasto: se gasta lo más viejo y lo que falta se mueve', () => {
    const datos = datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-01', 5000), renglonDe('abono', '2027-02', 5000)],
      compras: [gasto('2027-03', 5000, 5)],
      seguimientos: [dicho({ renglon: 'abono:2027-02', accion: 'mover', monto: 5000, a: '2027-03', dia: 10 })],
    });

    expect(falta(datos)).toEqual([['abono', '2027-03', 5000]]);
  });
});

/** La marca conserva su monto: lo que el hecho anulado había consumido vuelve a faltar en el mes de origen. */
describe('se anula un hecho anterior a una marca', () => {
  const datos = (accion: AccionDeSeguimiento, compras: ReturnType<typeof compra>[]) =>
    datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-04', 3000)],
      compras,
      seguimientos: [
        dicho({ renglon: 'abono:2027-04', accion, monto: 2000, dia: 10, ...(accion === 'mover' && { a: '2027-06' }) }),
      ],
    });
  const factura = gasto('2027-04', 1000, 5);

  it.each(['quitar', 'ya_se_hizo'] as const)('%s baja solo lo que se dijo', (accion) => {
    expect(falta(datos(accion, [factura]))).toEqual([]);
    expect(falta(datos(accion, []))).toEqual([['abono', '2027-04', 1000]]);
  });

  it('mover lleva solo lo que se dijo; el resto reaparece donde estaba', () => {
    expect(falta(datos('mover', [factura]))).toEqual([['abono', '2027-06', 2000]]);
    expect(falta(datos('mover', []))).toEqual([
      ['abono', '2027-04', 1000],
      ['abono', '2027-06', 2000],
    ]);
  });

  it('si el documento solo se corrige, conserva su momento y consume antes de la marca', () => {
    expect(falta(datos('quitar', [{ ...factura, centavos: 150_000 }]))).toEqual([]);
  });

  it('el mismo documento registrado después de la marca consume lo que quedó en su mes', () => {
    expect(falta(datos('mover', [{ ...factura, registradoEn: el(20) }]))).toEqual([['abono', '2027-06', 2000]]);
  });
});

describe('el resto pequeño', () => {
  const datos = (compras: ReturnType<typeof compra>[], seguimientos: Dicho[] = []) =>
    datosDeDinero({
      rubros: [ABONO],
      renglones: [renglonDe('abono', '2027-03', 1000), renglonDe('abono', '2027-04', 500)],
      compras,
      seguimientos: seguimientos.map(dicho),
    });

  it('terminado, no vuelve a faltar ni le quita a otro mes la factura que llega de ese mismo mes', () => {
    const compras = [gasto('2027-04', 430, 5), gasto('2027-04', 70, 6)];

    expect(falta(datos([compras[0]!, gasto('2027-03', 1000, 4)]))).toEqual([]);
    expect(falta(datos([gasto('2027-03', 1000, 4), ...compras]))).toEqual([]);
  });

  it('quitar baja lo que se dijo aunque deje poco', () => {
    const quitado = datos(
      [gasto('2027-03', 1000, 4), gasto('2027-04', 300, 5)],
      [{ renglon: 'abono:2027-04', accion: 'quitar', monto: 150, dia: 10 }],
    );

    expect(falta(quitado)).toEqual([['abono', '2027-04', 50]]);
  });
});
