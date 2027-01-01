import { describe, expect, it } from 'vitest';
import { pendienteDelPedido, type CantidadesDeLaLinea } from './pedido-pendiente.js';

const linea = (cambios: Partial<Record<keyof CantidadesDeLaLinea, number | boolean>>): CantidadesDeLaLinea => {
  const base = {
    ...{ entraABodega: true, pedida: 2000, cerrada: 0, porRecibos: 0, directa: 0, facturada: 0 },
    ...{ devueltaConReposicion: 0, devueltaSinReposicion: 0, ligadaEnBodega: 0, sinPrecio: 0 },
    ...cambios,
  };
  const entradas = Object.entries(base).map(([clave, valor]) => [
    clave,
    typeof valor === 'number' ? BigInt(valor) : valor,
  ]);
  return Object.fromEntries(entradas) as CantidadesDeLaLinea;
};

const pendiente = (cambios: Parameters<typeof linea>[0]) => Number(pendienteDelPedido(linea(cambios)).pendiente);

describe('lo que de una línea sigue como pedido', () => {
  it('en bodega, lo recibido y lo facturado de las mismas unidades se restan una sola vez', () => {
    expect(pendiente({})).toBe(2000);
    expect(pendiente({ porRecibos: 1200 })).toBe(800);
    expect(pendiente({ porRecibos: 1200, facturada: 1200, ligadaEnBodega: 1200 })).toBe(800);
    expect(pendiente({ porRecibos: 1980, facturada: 1200, ligadaEnBodega: 1200 })).toBe(20);
    expect(pendiente({ porRecibos: 1980, facturada: 1200, ligadaEnBodega: 1200, cerrada: 20 })).toBe(0);
    expect(pendiente({ facturada: 2000 })).toBe(0);
  });

  it('en un servicio, la conformidad no lo baja: solo la factura y lo cerrado', () => {
    const servicio = { entraABodega: false, pedida: 10 };
    expect(pendiente({ ...servicio, porRecibos: 10 })).toBe(10);
    expect(pendiente({ ...servicio, porRecibos: 10, facturada: 4 })).toBe(6);
    expect(pendiente({ ...servicio, porRecibos: 4, cerrada: 6 })).toBe(4);
  });

  it('lo recibido sin precio no entró a la bodega y sigue como pedido', () => {
    expect(pendiente({ porRecibos: 500, sinPrecio: 500 })).toBe(2000);
  });

  it('lo devuelto sin reposición deja de esperarse y con reposición vuelve a pedirse', () => {
    const facturado = { porRecibos: 2000, facturada: 2000, ligadaEnBodega: 2000 };
    expect(pendiente({ ...facturado, devueltaSinReposicion: 100 })).toBe(0);
    expect(pendiente({ ...facturado, devueltaConReposicion: 100 })).toBe(100);
    expect(pendiente({ facturada: 100, devueltaSinReposicion: 100 })).toBe(1900);
  });

  it('con entrega parcial, lo devuelto sin reposición se resta una sola vez', () => {
    const parcial = { porRecibos: 1200, facturada: 1200, ligadaEnBodega: 1200 };
    expect(pendiente({ ...parcial, devueltaSinReposicion: 100 })).toBe(800);
    expect(pendiente({ ...parcial, devueltaConReposicion: 100 })).toBe(900);
    expect(pendiente({ ...parcial, porRecibos: 1980, devueltaSinReposicion: 100 })).toBe(20);
    expect(pendiente({ ...parcial, devueltaSinReposicion: 100, cerrada: 800 })).toBe(0);
  });

  it('lo que llega después de ligar la factura no se cuenta además como entrega sin factura', () => {
    const parte = (cambios: Parameters<typeof linea>[0]) => pendienteDelPedido(linea(cambios)).yaFacturadoDeLaEntrega;
    expect(parte({ porRecibos: 1200, facturada: 1200 })).toBe(1);
    expect(parte({ porRecibos: 1200, facturada: 600 })).toBe(0.5);
    expect(parte({ porRecibos: 1200, facturada: 600, directa: 600 })).toBe(0);
    expect(parte({ porRecibos: 1200, facturada: 1200, ligadaEnBodega: 1200 })).toBe(0);
  });
});
