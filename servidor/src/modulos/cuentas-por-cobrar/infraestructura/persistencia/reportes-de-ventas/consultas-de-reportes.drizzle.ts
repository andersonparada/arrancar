import type {
  ConsultasDeCajaParaReportes,
  ConsultasDeVentasParaReportes,
} from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import { cierres, movimientos, movimientosEnTransito } from './caja.consulta.js';
import { continuidad, documentosPorRevisar } from './continuidad.consulta.js';
import { devolucionesDelPeriodo, lineasDevueltas } from './devoluciones.consulta.js';
import { documentosPorVentaAnulada } from './documentos-por-venta-anulada.consulta.js';
import { lineasEntregadas, lineasSinDescarga, lineasVendidas } from './lineas.consulta.js';
import { abonosFueraDeOrden, cobrosAnulados } from './recibos.consulta.js';
import { vencidosAutorizados } from './vencidos.consulta.js';
import { pedidosPendientes, ventasAnuladas, ventasDeControl, ventasDelPeriodo } from './ventas.consulta.js';

/** Las lecturas de los reportes de ventas, con la transacción en curso. */
export const consultasDeVentasParaReportes = (): ConsultasDeVentasParaReportes => ({
  ventasDelPeriodo,
  ventasDeControl,
  devolucionesDelPeriodo,
  lineasEntregadas: async (filtro) => [...(await lineasEntregadas(filtro)), ...(await lineasDevueltas(filtro))],
  lineasVendidas,
  lineasSinDescarga,
  ventasAnuladas,
  vencidosAutorizados,
  pedidosPendientes,
  documentosPorVentaAnulada,
});

export const consultasDeCajaParaReportes = (): ConsultasDeCajaParaReportes => ({
  cierres,
  movimientos,
  movimientosEnTransito,
  cobrosAnulados,
  abonosFueraDeOrden,
  continuidad,
  documentosPorRevisar,
});
