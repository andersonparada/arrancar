/** Lo que Órdenes de compra le dice a Presupuestos: lo que sigue como pedido de cada cosa, en quetzales. */
import type { MedidaDelPedido, PedidoDeCompras } from '../../core/contratos/presupuestos-pedido.contratos.js';
import type { DestinoDelCosto } from './linea-de-orden.js';
import { pendienteDelPedido, type CantidadesDeLaLinea, type PendienteDeLaLinea } from './pedido-pendiente.js';

/** Una cosa de una orden enviada, con lo que se sabe de ella. Los montos van en la moneda de la orden. */
export interface LineaPedidaGuardada {
  lineaId: string;
  proveedorId: string;
  proveedor: string;
  conceptoId: string;
  destino: DestinoDelCosto;
  fecha: string;
  enviadaEn: string;
  totalCentavos: number;
  costoCentavos: number;
  /** El tipo oficial de la orden a quetzales. */
  tipoOficial: number;
  /** Se pidió sin precio ni estimado. */
  sinPrecio: boolean;
  /** Su proveedor tiene una factura del mismo concepto sin ligar a ninguna orden. */
  sinLigar: boolean;
  cantidades: CantidadesDeLaLinea;
}

export const MEDIDA_DEL_DESTINO: Record<DestinoDelCosto, MedidaDelPedido> = {
  gasto: 'gasto',
  inventario: 'compra',
  activo_fijo: 'inversion',
};

function salidaDe(linea: LineaPedidaGuardada, { pendiente, yaFacturadoDeLaEntrega }: PendienteDeLaLinea) {
  const parte = Number(pendiente) / Number(linea.cantidades.pedida);
  const enQuetzales = (centavos: number) => Math.round(centavos * linea.tipoOficial * parte);
  const { lineaId, proveedorId, proveedor, conceptoId, fecha, enviadaEn, destino } = linea;
  return {
    ...{ lineaId, proveedorId, proveedor, conceptoId, fecha, enviadaEn },
    medida: MEDIDA_DEL_DESTINO[destino],
    sinIvaCentavos: enQuetzales(linea.costoCentavos),
    conIvaCentavos: enQuetzales(linea.totalCentavos),
    yaFacturadoDeLaEntrega,
  };
}

export function loPedido(lineas: readonly LineaPedidaGuardada[]): PedidoDeCompras {
  const conSaldo = lineas.map((linea) => ({ linea, saldo: pendienteDelPedido(linea.cantidades) }));
  const porLlegar = conSaldo.filter(({ saldo }) => saldo.pendiente > 0n);
  return {
    conceptoDeLinea: Object.fromEntries(lineas.map(({ lineaId, conceptoId }) => [lineaId, conceptoId])),
    lineas: conSaldo
      .filter(({ saldo }) => saldo.pendiente > 0n || saldo.yaFacturadoDeLaEntrega > 0)
      .map(({ linea, saldo }) => salidaDe(linea, saldo)),
    sinPrecio: porLlegar.filter(({ linea }) => linea.sinPrecio).length,
    posibleRepetido: porLlegar.some(({ linea }) => linea.sinLigar),
  };
}
