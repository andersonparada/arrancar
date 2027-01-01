import { describe, expect, it } from 'vitest';
import type { LineaPedidaPendiente } from '../../../core/contratos/presupuestos-pedido.contratos.js';
import { comprasSinFactura, pedidosDelReporte } from './en-el-reporte.js';
import { avisosDeLoPedido, entregasPorContar, type LoPedido } from './lo-pedido.js';

const linea: LineaPedidaPendiente = {
  ...{ lineaId: 'l1', proveedorId: 'p', proveedor: 'Cajas del Sur', medida: 'gasto', conceptoId: 'c-orden' },
  ...{ fecha: '2027-01-10', enviadaEn: '2027-01-05T10:00:00.000000Z', sinIvaCentavos: 1000, conIvaCentavos: 1120 },
  yaFacturadoDeLaEntrega: 0.25,
};
const entrega = {
  ...{ movimientoId: 'm', lineaDeOrigenId: 'l1', fecha: '2027-02-03', registradoEn: '2027-02-03T00:00:00.000000Z' },
  ...{ proveedorId: 'p', proveedor: 'Cajas del Sur', conceptoId: 'c-articulo', concepto: 'Cajas' },
  ...{ compraCentavos: 2000, porPagarCentavos: 2000, ivaCentavos: 240 },
};
const liga = {
  ...{ conceptoId: 'c', concepto: 'Cajas', fechaDeEntrada: '2027-01-20', fechaDeDocumento: '2027-02-02' },
  ...{ fechaDeLiga: '2027-03-01', recibidoCentavos: 500, facturadoCentavos: 600 },
};

function loPedido(cambios: Partial<LoPedido['recibido']> = {}): LoPedido {
  return {
    pedido: { conceptoDeLinea: { l1: 'c-orden' }, lineas: [linea], sinPrecio: 0, posibleRepetido: false },
    recibido: { entregas: [entrega], ligas: [], sinPrecio: 0, posibleRepetido: false, ...cambios },
    plazos: {},
  };
}

describe('lo pedido y lo recibido sin factura', () => {
  it('la entrega cuenta en el concepto de su orden aunque a la línea ya no le quede saldo', () => {
    const cerrada = loPedido();
    cerrada.pedido.lineas = [];

    expect(entregasPorContar(cerrada)[0]).toMatchObject({ conceptoDelPedido: 'c-orden', parte: 1 });
  });

  it('lo que ya cobra una factura ligada a la orden no se cuenta otra vez', () => {
    expect(comprasSinFactura(loPedido())).toMatchObject([{ centavos: 1500, mes: '2027-02-01' }]);
  });

  it('la liga deja lo recibido en su fecha y la diferencia de precio en la de la liga', () => {
    const movimientos = comprasSinFactura(loPedido({ entregas: [], ligas: [liga] }));

    expect(movimientos.map(({ mes, centavos }) => [mes, centavos])).toEqual([
      ['2027-01-01', 500],
      ['2027-02-01', -600],
      ['2027-03-01', 100],
    ]);
  });

  it('si la factura llegó antes que la mercadería, la liga no mueve nada', () => {
    const despues = { ...liga, fechaDeEntrada: '2027-02-05' };

    expect(comprasSinFactura(loPedido({ entregas: [], ligas: [despues] }))).toEqual([]);
  });

  it('lo atrasado cuenta en el mes en curso', () => {
    const contexto = { mesActual: '2027-03-01', cuentaDelConcepto: () => null };

    expect(pedidosDelReporte(loPedido(), contexto)).toMatchObject([{ mes: '2027-03-01', centavos: 1000 }]);
  });

  it('avisa de lo que no se pudo sumar y de lo que podría ir dos veces', () => {
    const dudoso = loPedido({ sinPrecio: 1, posibleRepetido: true });
    dudoso.pedido.sinPrecio = 2;

    expect(avisosDeLoPedido(dudoso)).toEqual(['pedido_sin_precio', 'entregas_sin_precio', 'posible_repetido']);
  });
});
