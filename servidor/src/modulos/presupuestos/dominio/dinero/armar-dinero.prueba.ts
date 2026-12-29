/** Los ejemplos a mano del diseño (§10) y del agrónomo, cifra por cifra. */
import { describe, expect, it } from 'vitest';
import {
  aporte,
  compra,
  datosDeDinero,
  marca,
  pago,
  renglonDe,
  rubroDeDinero,
  saldoDe,
  venta,
} from '../../pruebas/dinero.js';
import { armarDineroPorMes } from './armar-dinero.js';
import type { DatosDelDinero } from './entrada.js';

const terminan = (datos: DatosDelDinero) => armarDineroPorMes(datos).meses.map((mes) => mes.termina);

const INGRESO = rubroDeDinero('ventas', { mide: 'ingreso' });
const ABONO = rubroDeDinero('abono', { mide: 'compra' });

/** Empieza mayo con 60,000; entra 8, 8, 10 y 10 mil; lo que ya se debe, más 12,000 de abono pagado en agosto. */
function ejemploDelDiseno(extra: Partial<DatosDelDinero> = {}, debido: number[] = []): DatosDelDinero {
  const fechas = ['2027-05-28', '2027-06-28', '2027-07-28', '2027-08-28'];
  const entra = [8000, 8000, 10000, 10000];
  const sale = [29000, 33000, 23000, 14000];
  const pagos = fechas.flatMap((fecha, i) => [pago('entra', fecha, entra[i]!), pago('sale', fecha, sale[i]!)]);
  pagos.push(...debido.map((monto) => pago('sale', '2027-08-15', monto)));
  return datosDeDinero({
    rubros: [ABONO],
    renglones: [{ ...renglonDe('abono', '2027-05', 12000), mesesParaPagar: 3 }],
    aportes: [saldoDe(60000), aporte({ titulo: 'Cuentas', pagos })],
    ...extra,
  });
}

const hecho = (monto: number) => ({ compras: [compra('2027-05', monto, 'abono')] });

describe('el ejemplo del diseño (§10)', () => {
  it('termina cada mes con lo que empieza, más lo que entra, menos lo que sale', () => {
    const dinero = armarDineroPorMes(ejemploDelDiseno());

    expect(dinero.meses.map((m) => [m.empieza, m.entra, m.sale, m.termina])).toEqual([
      ['60000.00', '8000.00', '29000.00', '39000.00'],
      ['39000.00', '8000.00', '33000.00', '14000.00'],
      ['14000.00', '10000.00', '23000.00', '1000.00'],
      ['1000.00', '10000.00', '26000.00', '-15000.00'],
    ]);
    expect(dinero.primerMesEnQueFalta).toEqual({ mes: '2027-08-01', falta: '15000.00' });
  });

  it('la factura consume lo previsto: no se repite y la diferencia sí cuenta', () => {
    expect(terminan(ejemploDelDiseno(hecho(12600), [12600])).at(-1)).toBe('-15600.00');
    // Factura de 9,000 sin responder por los 3,000 de resto: siguen en agosto.
    expect(terminan(ejemploDelDiseno(hecho(9000), [9000])).at(-1)).toBe('-15000.00');
  });

  it('«ya no lo voy a gastar» quita el resto', () => {
    const seguimientos = [marca('abono:2027-05', 'quitar', 3000)];

    expect(terminan(ejemploDelDiseno({ ...hecho(9000), seguimientos }, [9000])).at(-1)).toBe('-12000.00');
  });

  it('sin comprar ni responder, al pasar mayo se arrastra con su mes de pago y pregunta', () => {
    const datos = ejemploDelDiseno({ hoy: '2027-06-01', meses: 3 });
    const junio = datos.aportes[1]!;
    const dinero = armarDineroPorMes({
      ...datos,
      aportes: [saldoDe(39000), aporte({ pagos: junio.pagos!.filter(({ fecha }) => fecha > '2027-06') })],
    });

    expect(dinero.meses.at(-1)!.termina).toBe('-15000.00');
    expect(dinero.porResponder).toMatchObject([{ rubro: 'abono', mes: '2027-05-01', monto: '12000.00' }]);
  });

  it('con retención de ISR: se entera en junio y al proveedor se le paga neto en agosto', () => {
    const datos = ejemploDelDiseno(hecho(12600), [12037.5]);
    const retencionesPorEnterar = [pago('sale', '2027-06-10', 562.5)];

    expect(terminan({ ...datos, retencionesPorEnterar }).slice(1)).toEqual(['13437.50', '437.50', '-15600.00']);
  });
});

describe('arrastre', () => {
  const datos = (extra: Partial<DatosDelDinero>) =>
    datosDeDinero({
      hoy: '2027-06-10',
      meses: 1,
      rubros: [rubroDeDinero('luz'), ABONO],
      renglones: [renglonDe('luz', '2027-05', 500), renglonDe('abono', '2027-05', 12000)],
      ...extra,
    });

  it('con gasto y hasta Q100 de resto no pregunta; lo demás sí', () => {
    const dinero = armarDineroPorMes(
      datos({ compras: [compra('2027-05', 430, 'luz'), compra('2027-05', 9000, 'abono')] }),
    );

    expect(dinero.porResponder).toMatchObject([{ rubro: 'abono', monto: '3000.00' }]);
    expect(dinero.meses[0]!.sale).toBe('3000.00');
  });

  it('si no se gastó nada, pregunta aunque sea poco', () => {
    const dinero = armarDineroPorMes(datos({ renglones: [renglonDe('luz', '2027-05', 60)] }));

    expect(dinero.porResponder).toMatchObject([{ rubro: 'luz', monto: '60.00' }]);
  });

  it('mover lo atrasado lo lleva al mes elegido y deja de preguntar', () => {
    const dinero = armarDineroPorMes(
      datos({
        meses: 2,
        renglones: [renglonDe('abono', '2027-05', 12000)],
        seguimientos: [{ ...marca('abono:2027-05', 'mover', 12000), mesNuevo: '2027-07-01' }],
      }),
    );

    expect(dinero.porResponder).toEqual([]);
    expect(dinero.meses.map((m) => m.sale)).toEqual(['0.00', '12000.00']);
  });

  it('un ingreso que no llegó no suma hasta que la persona diga que todavía lo espera', () => {
    const base = { rubros: [INGRESO], renglones: [renglonDe('ventas', '2027-05', 10000)] };
    const sinRespuesta = armarDineroPorMes(datos(base));
    const confirmado = armarDineroPorMes(
      datos({ ...base, seguimientos: [{ ...marca('ventas:2027-05', 'mover', 10000), mesNuevo: '2027-06-01' }] }),
    );

    expect(sinRespuesta.meses[0]!.entra).toBe('0.00');
    expect(sinRespuesta.sinConfirmar).toMatchObject([{ rubro: 'ventas', monto: '10000.00' }]);
    expect(confirmado.meses[0]!.entra).toBe('10000.00');
    expect(confirmado.sinConfirmar).toEqual([]);
  });

  it('de 240 quintales previstos y 140 vendidos quedan 100 sin confirmar', () => {
    const dinero = armarDineroPorMes(
      datos({
        hoy: '2027-11-02',
        rubros: [INGRESO],
        renglones: [renglonDe('ventas', '2027-10', 38400)],
        aportes: [aporte({ hechos: [venta('2027-10', 22400)] })],
      }),
    );

    expect(dinero.sinConfirmar).toMatchObject([{ monto: '16000.00' }]);
  });

  it('las ventas consumen el total de ingresos previstos, por orden de rubro', () => {
    const otros = rubroDeDinero('otros', { mide: 'ingreso', orden: 2 });
    const dinero = armarDineroPorMes(
      datos({
        meses: 1,
        rubros: [otros, INGRESO],
        renglones: [renglonDe('ventas', '2027-06', 1000), renglonDe('otros', '2027-06', 1000)],
        aportes: [aporte({ hechos: [venta('2027-06', 1200)] })],
      }),
    );

    expect(dinero.meses[0]!.lineas).toMatchObject([{ concepto: 'otros', monto: '800.00' }]);
  });
});

/** Cuatro manzanas de maíz: renta, tractor, jornales, abono (Q3,600 ya en bodega) y venta. Sin separar IVA. */
describe('el ejemplo del agrónomo', () => {
  const rubros = ['renta', 'tractor', 'jornales', 'abono'].map((id) =>
    rubroDeDinero(id, { mide: id === 'abono' ? 'compra' : 'gasto' }),
  );
  const renglones = [
    renglonDe('renta', '2027-04', 6000),
    renglonDe('tractor', '2027-05', 3000),
    renglonDe('jornales', '2027-05', 4000),
    renglonDe('jornales', '2027-06', 3000),
    renglonDe('jornales', '2027-09', 5000),
    { ...renglonDe('abono', '2027-05', 6000), mesesParaPagar: 3 },
    renglonDe('ventas', '2027-10', 22400),
    renglonDe('ventas', '2027-12', 16000),
  ];
  const datos = (extra: Partial<DatosDelDinero> = {}) =>
    datosDeDinero({ hoy: '2027-04-01', meses: 9, rubros: [...rubros, INGRESO], renglones, ...extra });
  const salen = ['6000.00', '7000.00', '3000.00', '0.00', '6000.00', '5000.00', '0.00', '0.00', '0.00'];
  const siembra = aporte({
    titulo: 'Sus siembras',
    siembras: [
      {
        nombre: 'Maíz',
        presupuestadoCentavos: 3_060_000,
        gastadoCentavos: 0,
        porMes: [],
        fechaDeCosecha: null,
        cantidadEsperada: '240',
      },
    ],
  });

  it('salen 27,000 y entran 38,400', () => {
    const { meses } = armarDineroPorMes(datos());

    expect(meses.map((m) => m.sale)).toEqual(salen);
    expect(meses.map((m) => m.entra).filter((monto) => monto !== '0.00')).toEqual(['22400.00', '16000.00']);
  });

  it('con el presupuesto de la siembra a la par, el total no cambia: va aparte', () => {
    const con = armarDineroPorMes(datos({ aportes: [siembra] }));

    expect(con.meses).toEqual(armarDineroPorMes(datos()).meses);
    expect(con.siembras?.siembras).toMatchObject([{ presupuestado: '30600.00' }]);
    expect(con.incompleto).toBe(false);
  });

  it('la factura del abono se queda como deuda de agosto; aplicarlo después no cambia nada', () => {
    const conFactura = datos({
      compras: [compra('2027-05', 6000, 'abono')],
      aportes: [aporte({ pagos: [pago('sale', '2027-08-20', 6000)] })],
    });

    expect(armarDineroPorMes(conFactura).meses.map((m) => m.sale)).toEqual(salen);
  });
});

describe('lo que la pantalla necesita saber de lo atrasado', () => {
  const PRESTAMO = rubroDeDinero('prestamo', { mide: 'solo_dinero', sentido: 'entra' });
  const datos = (extra: Partial<DatosDelDinero> = {}) =>
    datosDeDinero({
      meses: 2,
      rubros: [ABONO, PRESTAMO],
      renglones: [
        { ...renglonDe('abono', '2027-04', 1000), mesesParaPagar: 1 },
        { ...renglonDe('prestamo', '2027-04', 5000), mesesParaPagar: 2 },
      ],
      ...extra,
    });

  it('manda el plazo, el sentido y lo que mide cada rubro', () => {
    const dinero = armarDineroPorMes(datos());

    expect(dinero.porResponder).toMatchObject([{ mesesParaPagar: 1, sentido: 'sale', mide: 'compra' }]);
    expect(dinero.sinConfirmar).toMatchObject([{ mesesParaPagar: 2, sentido: 'entra', mide: 'solo_dinero' }]);
  });

  it('lo atrasado que se pasa a este mes se paga después, con su plazo', () => {
    const seguimientos = [{ ...marca('abono:2027-04', 'mover', 1000), mesNuevo: '2027-05-01' }];

    expect(armarDineroPorMes(datos()).meses.map((m) => m.sale)).toEqual(['1000.00', '0.00']);
    expect(armarDineroPorMes(datos({ seguimientos })).meses.map((m) => m.sale)).toEqual(['0.00', '1000.00']);
  });
});

describe('vencidos y mes en curso', () => {
  it('lo vencido por cobrar va aparte; lo vencido por pagar, en este mes', () => {
    const pagos = [pago('sale', '2027-03-01', 4000), pago('entra', '2027-04-30', 5000)];
    const dinero = armarDineroPorMes(datosDeDinero({ meses: 1, aportes: [saldoDe(3000), aporte({ pagos })] }));

    expect(dinero.meses[0]!.termina).toBe('-1000.00');
    expect(dinero.leDebenVencido).toMatchObject([{ total: '5000.00' }]);
  });

  it('empieza con el saldo de hoy y solo suma lo pendiente', () => {
    const pagos = [pago('sale', '2027-05-25', 5000)];
    const dinero = armarDineroPorMes(datosDeDinero({ meses: 1, aportes: [saldoDe(12000), aporte({ pagos })] }));

    expect(dinero.meses[0]).toMatchObject({ empieza: '12000.00', termina: '7000.00' });
  });

  it('sin el permiso del módulo solo se ve el total', () => {
    const pagos = [pago('sale', '2027-05-25', 5000)];
    const dinero = armarDineroPorMes(
      datosDeDinero({ meses: 1, permisos: new Set(), aportes: [saldoDe(12000), aporte({ pagos })] }),
    );

    expect(dinero.saldos).toEqual([{ titulo: 'Bancos', total: '12000.00', detalle: null }]);
    expect(dinero.meses[0]!.lineas).toEqual([{ origen: 'Bancos', concepto: null, sentido: 'sale', monto: '5000.00' }]);
  });
});

describe('lo previsto que se puede marcar', () => {
  it('va por renglón y mes, con su mes de pago y lo movido a ese mes junto', () => {
    const datos = ejemploDelDiseno({
      seguimientos: [{ ...marca('abono:2027-05', 'mover', 2000), mesNuevo: '2027-06-01' }],
    });

    const { previsto, conVentas } = armarDineroPorMes(datos);

    expect(previsto.map((p) => [p.renglonId, p.mes, p.mesDePago, p.sinIva, p.sentido, p.mide])).toEqual([
      ['abono:2027-05', '2027-05-01', '2027-08-01', '10000.00', 'sale', 'compra'],
      ['abono:2027-05', '2027-06-01', '2027-09-01', '2000.00', 'sale', 'compra'],
    ]);
    expect(conVentas).toBe(datos.conVentas);
  });
});
