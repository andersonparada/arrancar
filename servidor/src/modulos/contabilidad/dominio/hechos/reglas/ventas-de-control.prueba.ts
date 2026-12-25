import { describe, expect, it } from 'vitest';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';
import { ReglaDeVentaAnulada, ReglaDeVentaRegistrada } from './ventas-de-control.js';

const venta = (cambios: object = {}) =>
  evento('cuentas-por-cobrar.venta_registrada', {
    ...{ fecha: '2026-07-01', ventaId: 'venta', clase: 'control', entrega: 'entregada', clienteId: 'cliente' },
    ...{ inscrita: false, regimenIva: null, totalCentavos: 500, pagos: [] },
    lineas: [
      { tipo: 'articulo', conceptoDeIngresoId: 'maiz', totalCentavos: 300, esComponenteDeCombo: false },
      { tipo: 'articulo', conceptoDeIngresoId: 'maiz', totalCentavos: 200, esComponenteDeCombo: false },
    ],
    ...cambios,
  });
const planear = (datos: object = {}) => new ReglaDeVentaRegistrada().planear(venta(datos));

describe('la venta sin factura', () => {
  it('de contado sin recibo entra al dinero; lo demás queda al cliente y el ingreso va por concepto', () => {
    const plan = planear({ pagos: [{ cobroId: null, destinoDelDinero: 'caja', montoCentavos: 200 }] });

    expect(plan).toMatchObject({ tipo: 'partida', partida: { soloSiCambiaDeCuenta: true } });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'caja_de_ventas', debe: 200, haber: 0 },
      { rol: 'clientes', clienteId: 'cliente', debe: 300, haber: 0 },
      { rol: 'ingresos_por_ventas', llave: 'maiz', debe: 0, haber: 500 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('el pago con recibo no se repite: lo dice el cobro', () => {
    const plan = planear({ pagos: [{ cobroId: 'recibo', destinoDelDinero: 'caja', montoCentavos: 500 }] });

    expect(lineasDe(plan)[0]).toMatchObject({ rol: 'clientes', debe: 500 });
  });

  it('el pedido sin entregar y la venta con factura no llevan partida', () => {
    expect(planear({ entrega: 'pendiente' }).tipo).toBe('sin_partida');
    expect(planear({ clase: 'formal' }).tipo).toBe('sin_partida');
  });

  it.each([
    ['sin régimen', { inscrita: true }, 'régimen'],
    ['del régimen general', { inscrita: true, regimenIva: 'general' }, 'IVA pendiente'],
    ['con tarjeta', { pagos: [{ cobroId: null, destinoDelDinero: 'tarjeta_por_liquidar' }] }, 'tarjeta'],
  ])('%s queda a la vista, sin adivinar', (_caso, cambios, texto) => {
    expect(planear(cambios)).toMatchObject({ tipo: 'sin_regla', detalle: expect.stringContaining(texto) });
  });

  it('anulada después de entregarse se reversa; un pedido cancelado no tiene qué deshacer', () => {
    const anulada = (entregada: boolean) =>
      new ReglaDeVentaAnulada().planear(
        evento('cuentas-por-cobrar.venta_anulada', {
          ...{ fecha: '2026-07-09', ventaId: 'venta', clase: 'control', entregada },
        }),
      );

    expect(anulada(true)).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { fechaDelHecho: '2026-07-09', cancelacion: { forma: 'reversar' } },
    });
    expect(anulada(false).tipo).toBe('sin_partida');
  });
});
