import { describe, expect, it } from 'vitest';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';
import {
  ReglaDeDevolucionDeVentaRegistrada,
  ReglaDeDevolucionDeVentasAnulada,
  ReglaDeSaldoDevuelto,
} from './ventas-devoluciones.js';

/** Los ejemplos del plan: se devuelven Q336.00 de maíz. */
const devolucion = (cambios: object = {}) =>
  new ReglaDeDevolucionDeVentaRegistrada().planear(
    evento('cuentas-por-cobrar.devolucion_de_venta_registrada', {
      ...{ devolucionId: 'dv', ventaId: 'venta', clase: 'control', fecha: '2026-07-01', clienteId: 'cliente' },
      ...{ inscrita: false, regimenIva: null, totalCentavos: 33600, directo: null },
      lineas: [{ conceptoDeIngresoId: 'maiz', tipo: 'articulo', totalCentavos: 33600 }],
      ...cambios,
    }),
  );

const enEfectivo = (montoCentavos: number) => ({ directo: { montoCentavos, destinoDelDinero: 'caja' } });

describe('la devolución sin factura', () => {
  it('pagada de contado sin cartera: rebaja las ventas y sale de la caja', () => {
    const plan = devolucion(enEfectivo(33600));

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'ingresos_por_ventas', llave: 'maiz', debe: 33600, haber: 0 },
      { rol: 'caja_de_ventas', debe: 0, haber: 33600 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('por la cartera (baja la deuda o queda a favor): rebaja las ventas contra Clientes', () => {
    expect(lineasDe(devolucion())).toMatchObject([
      { rol: 'ingresos_por_ventas', debe: 33600 },
      { rol: 'clientes', clienteId: 'cliente', haber: 33600 },
    ]);
  });

  it('en el régimen general rebaja también el IVA pendiente de lo gravado', () => {
    const plan = devolucion({
      ...{ inscrita: true, regimenIva: 'general', condicion: 'contado' },
      lineas: [{ conceptoDeIngresoId: 'maiz', tipo: 'articulo', claseFiscal: 'gravada', totalCentavos: 33600 }],
    });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'ingresos_por_ventas', debe: 30000 },
      { rol: 'iva_pendiente_de_documentar', debe: 3600, haber: 0 },
      { rol: 'clientes', haber: 33600 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('usa el IVA que Ventas ya calculó para cada línea, sin recalcularlo (D6)', () => {
    const plan = devolucion({
      ...{ inscrita: true, regimenIva: 'general', condicion: 'contado', totalCentavos: 500 },
      lineas: [
        { conceptoDeIngresoId: 'maiz', tipo: 'articulo', claseFiscal: 'gravada', totalCentavos: 500, ivaCentavos: 53 },
      ],
    });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'ingresos_por_ventas', debe: 447 },
      { rol: 'iva_pendiente_de_documentar', debe: 53 },
      { rol: 'clientes', haber: 500 },
    ]);
  });

  it('en el régimen general, sin decir qué parte es gravada queda a la vista', () => {
    expect(devolucion({ inscrita: true, regimenIva: 'general' })).toMatchObject({ tipo: 'sin_regla' });
  });

  it('con factura no lleva partida propia: la hace la nota', () => {
    expect(devolucion({ clase: 'formal' }).tipo).toBe('sin_partida');
  });

  it.each([
    ['de un combo', { lineas: [{ conceptoDeIngresoId: null, tipo: 'combo', totalCentavos: 1 }] }, 'combo'],
    ['con tarjeta', { directo: { montoCentavos: 1, destinoDelDinero: 'tarjeta_por_liquidar' } }, 'tarjeta'],
  ])('%s queda a la vista, sin adivinar', (_caso, cambios, texto) => {
    expect(devolucion(cambios)).toMatchObject({ tipo: 'sin_regla', detalle: expect.stringContaining(texto) });
  });
});

const saldo = (cambios: object = {}) =>
  new ReglaDeSaldoDevuelto().planear(
    evento('cuentas-por-cobrar.devolucion_registrada', {
      ...{ devolucionId: 'd', clienteId: 'cliente', fecha: '2026-07-01', montoCentavos: 500, movimientoId: null },
      ...{ destinoDelDinero: 'valores_por_depositar' },
      origenes: [
        { cobroId: null, abonoId: 'nota', montoCentavos: 300 },
        { cobroId: 'recibo', abonoId: null, montoCentavos: 200 },
      ],
      ...cambios,
    }),
  );

describe('la entrega de un saldo a favor', () => {
  it('descarga Clientes o Anticipos según de dónde venía, y saca el dinero', () => {
    const plan = saldo();

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'clientes', debe: 300 },
      { rol: 'anticipos_de_clientes', debe: 200 },
      { rol: 'valores_por_depositar', haber: 500 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('por Bancos abona la cuenta bancaria', () => {
    const plan = saldo({ destinoDelDinero: 'banco', cuentaBancariaId: 'cuenta' });

    expect(lineasDe(plan).at(-1)).toMatchObject({ rol: 'cuenta_bancaria', llave: 'cuenta', haber: 500 });
  });

  it('un evento anterior, sin destino, queda a la vista', () => {
    expect(saldo({ destinoDelDinero: undefined }).tipo).toBe('sin_regla');
  });
});

it.each([
  ['cuentas-por-cobrar.devolucion_de_venta_anulada', 'cuentas-por-cobrar.devoluciones-de-venta'],
  ['cuentas-por-cobrar.devolucion_anulada', 'cuentas-por-cobrar.devoluciones'],
])('%s reversa su partida con la fecha de la anulación', (nombre, modulo) => {
  const plan = new ReglaDeDevolucionDeVentasAnulada().planear(
    evento(nombre, { devolucionId: 'x', fechaDeAnulacion: '2026-07-09' }),
  );

  expect(plan).toMatchObject({
    tipo: 'cancelacion',
    cancelacion: { fechaDelHecho: '2026-07-09', origen: { modulo, documentoId: 'x' } },
  });
});

describe('la devolución de una factura que no se pudo anular ni rebajar', () => {
  const porRegularizar = (cambios: object = {}) =>
    devolucion({ clase: 'formal', porRegularizar: true, inscrita: true, regimenIva: 'general', ...cambios });

  it('no toca las ventas ni el IVA: queda por regularizar contra Clientes', () => {
    const plan = porRegularizar({ totalCentavos: 11200 });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'devoluciones_por_regularizar', debe: 11200, haber: 0 },
      { rol: 'clientes', clienteId: 'cliente', haber: 11200 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('con el dinero entregado sale de la caja', () => {
    expect(lineasDe(porRegularizar(enEfectivo(33600)))).toMatchObject([
      { rol: 'devoluciones_por_regularizar', debe: 33600 },
      { rol: 'caja_de_ventas', haber: 33600 },
    ]);
  });
});
