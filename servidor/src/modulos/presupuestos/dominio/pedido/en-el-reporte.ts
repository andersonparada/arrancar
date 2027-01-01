/**
 * Lo pedido y lo recibido sin factura, para «Presupuestado y gastado» (§9 del diseño). Cada unidad cuenta una vez, en la
 * fecha de lo primero que ocurrió.
 */
import type { LigaDeEntrega } from '../../../core/contratos/presupuestos-pedido.contratos.js';
import type { MovimientoDeCompra, MovimientoDePedido } from '../contra-real/entrada.js';
import { entregasPorContar, mesDe, mesEsperado, type LoPedido } from './lo-pedido.js';

const compra = (movimiento: Pick<MovimientoDeCompra, 'conceptoId' | 'concepto' | 'mes' | 'centavos'>) => ({
  ...movimiento,
  medida: 'compra' as const,
  anterior: false,
});

/**
 * Lo que se recibió antes que su factura cuenta al recibir, al costo estimado: la factura, que el Libro cuenta el día de
 * su emisión, deja ahí solo lo que no se había recibido, y la diferencia de precio va en la fecha de la liga.
 */
function deUnaLiga(liga: LigaDeEntrega): MovimientoDeCompra[] {
  const { conceptoId, concepto, fechaDeEntrada, fechaDeDocumento, fechaDeLiga } = liga;
  const { recibidoCentavos, facturadoCentavos } = liga;
  if (fechaDeEntrada > fechaDeDocumento) return [];
  const en = (fecha: string, centavos: number) => compra({ conceptoId, concepto, mes: mesDe(fecha), centavos });
  return [
    en(fechaDeEntrada, recibidoCentavos),
    en(fechaDeDocumento, -facturadoCentavos),
    en(fechaDeLiga, facturadoCentavos - recibidoCentavos),
  ];
}

export function comprasSinFactura(loPedido: LoPedido): MovimientoDeCompra[] {
  const pendientes = entregasPorContar(loPedido).map((entrega) =>
    compra({
      conceptoId: entrega.conceptoDelPedido,
      concepto: entrega.concepto ?? 'Entregas sin concepto',
      mes: mesDe(entrega.fecha),
      centavos: Math.round(entrega.compraCentavos * entrega.parte),
    }),
  );
  return [...pendientes, ...loPedido.recibido.ligas.flatMap(deUnaLiga)];
}

export interface ContextoDelPedido {
  mesActual: string;
  /** La cuenta a la que Contabilidad llevará el concepto; nulo sin ella. */
  cuentaDelConcepto(conceptoId: string): string | null;
}

export function pedidosDelReporte({ pedido }: LoPedido, contexto: ContextoDelPedido): MovimientoDePedido[] {
  return pedido.lineas.map(({ medida, conceptoId, fecha, sinIvaCentavos }) => ({
    ...{ medida, conceptoId, centavos: sinIvaCentavos },
    mes: mesEsperado(fecha, contexto.mesActual),
    cuentaId: contexto.cuentaDelConcepto(conceptoId),
    sinMarcas: medida === 'gasto',
  }));
}
