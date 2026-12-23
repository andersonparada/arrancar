import { describe, expect, it } from 'vitest';
import {
  exigirCajaParaElPagoInicial,
  exigirPagosDeEntrega,
  exigirPagosSegunCondicion,
  usaCartera,
  type PagosSegunCondicion,
} from './condicion-de-venta.js';
import { CondicionDeVentaInvalida, PagoInicialSinCaja } from './errores-de-credito.js';
import { PagoNoCuadra } from './errores-de-ventas.js';
import { excedeElLimite } from './limite-de-credito.js';

const venta = (cambios: Partial<PagosSegunCondicion> = {}): PagosSegunCondicion => ({
  condicion: 'contado',
  entrega: 'entregada',
  totalEnCentavos: 5_000,
  pagadoEnCentavos: 5_000,
  conCliente: true,
  ...cambios,
});

describe('condición de la venta y sus pagos', () => {
  it('de contado paga el total; al crédito nada; mixto una parte', () => {
    expect(() => exigirPagosSegunCondicion(venta())).not.toThrow();
    expect(() => exigirPagosSegunCondicion(venta({ condicion: 'credito', pagadoEnCentavos: 0 }))).not.toThrow();
    expect(() => exigirPagosSegunCondicion(venta({ condicion: 'mixto', pagadoEnCentavos: 2_000 }))).not.toThrow();
  });

  it('rechaza los pagos que no cuadran con la condición', () => {
    expect(() => exigirPagosSegunCondicion(venta({ pagadoEnCentavos: 4_000 }))).toThrow(PagoNoCuadra);
    expect(() => exigirPagosSegunCondicion(venta({ condicion: 'mixto' }))).toThrow();
    expect(() => exigirPagosSegunCondicion(venta({ condicion: 'credito', pagadoEnCentavos: 1_000 }))).toThrow();
  });

  it('fiar o anticipar exige saber a quién', () => {
    const fiada = venta({ condicion: 'credito', pagadoEnCentavos: 0, conCliente: false });
    expect(() => exigirPagosSegunCondicion(fiada)).toThrow();
  });

  it('en la caja directa no se recibe pago inicial mixto ni anticipo', () => {
    const mixta = { ...venta({ condicion: 'mixto', pagadoEnCentavos: 1_000 }), esDirecta: true };
    expect(() => exigirCajaParaElPagoInicial(mixta)).toThrow(PagoInicialSinCaja);
  });

  it('en la caja directa un pedido es solo al crédito', () => {
    const contado = { ...venta({ entrega: 'pendiente', pagadoEnCentavos: 0 }), esDirecta: true };
    expect(() => exigirCajaParaElPagoInicial(contado)).toThrow(PagoInicialSinCaja);
    const fiado = { ...venta({ condicion: 'credito', entrega: 'pendiente', pagadoEnCentavos: 0 }), esDirecta: true };
    expect(() => exigirCajaParaElPagoInicial(fiado)).not.toThrow();
  });

  it('solo lo de contado y entregado queda fuera de la cartera', () => {
    expect(usaCartera(venta())).toBe(false);
    expect(usaCartera(venta({ condicion: 'credito', pagadoEnCentavos: 0 }))).toBe(true);
    expect(usaCartera(venta({ entrega: 'pendiente' }))).toBe(true);
  });
});

describe('pagos al entregar un pedido', () => {
  const entrega = { totalEnCentavos: 5_000, anticipadoEnCentavos: 2_000 };

  it('de contado cobra lo que falta y mixto hasta lo que falta', () => {
    expect(() => exigirPagosDeEntrega({ ...entrega, condicion: 'contado', cobradoEnCentavos: 3_000 })).not.toThrow();
    expect(() => exigirPagosDeEntrega({ ...entrega, condicion: 'mixto', cobradoEnCentavos: 1_000 })).not.toThrow();
    expect(() => exigirPagosDeEntrega({ ...entrega, condicion: 'contado', cobradoEnCentavos: 1_000 })).toThrow(
      PagoNoCuadra,
    );
    expect(() => exigirPagosDeEntrega({ ...entrega, condicion: 'mixto', cobradoEnCentavos: 4_000 })).toThrow(
      PagoNoCuadra,
    );
    expect(() => exigirPagosDeEntrega({ ...entrega, condicion: 'credito', cobradoEnCentavos: 1 })).toThrow(
      CondicionDeVentaInvalida,
    );
  });
});

describe('límite de crédito', () => {
  it('se excede solo si hay límite y la deuda lo pasa', () => {
    const datos = { saldoEnCentavos: 800, porFinanciarEnCentavos: 300 };
    expect(excedeElLimite({ ...datos, limiteEnCentavos: null })).toBe(false);
    expect(excedeElLimite({ ...datos, limiteEnCentavos: 1_100 })).toBe(false);
    expect(excedeElLimite({ ...datos, limiteEnCentavos: 1_099 })).toBe(true);
  });
});
