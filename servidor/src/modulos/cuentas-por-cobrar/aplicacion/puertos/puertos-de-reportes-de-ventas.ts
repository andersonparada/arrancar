import type * as Filas from '../../dominio/reportes-de-ventas/filas-leidas.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';

export interface FiltroDeVentas extends Rango {
  cajaId?: string | undefined;
  formaId?: string | undefined;
  vendedorId?: string | undefined;
}

export interface FiltroDeLineas extends FiltroDeVentas {
  /** La tasa del IVA, en porcentaje. */
  tasaDeIva: string;
}

export interface FiltroDeMovimientos extends Rango {
  cajaId?: string | undefined;
  tipo?: string | undefined;
}

/** Las lecturas de los reportes de ventas; la seguridad de la base limita cada una a las cajas que ve quien pide. */
export interface ConsultasDeVentasParaReportes {
  /** Las entregadas en el período y las anuladas dentro de él. */
  ventasDelPeriodo(filtro: FiltroDeVentas): Promise<Filas.VentaLeida[]>;
  /** Las devoluciones hechas en el período y las anuladas dentro de él. */
  devolucionesDelPeriodo(filtro: FiltroDeVentas): Promise<Filas.DevolucionLeida[]>;
  ventasDeControl(filtro: FiltroDeVentas): Promise<Filas.VentaLeida[]>;
  /** Lo entregado en el período, menos (en negativo) lo anulado y lo devuelto en él. Un combo va en una sola línea. */
  lineasEntregadas(filtro: FiltroDeLineas): Promise<Filas.LineaLeida[]>;
  /** Las líneas de las ventas vigentes hechas en el período. */
  lineasVendidas(filtro: FiltroDeLineas): Promise<Filas.LineaLeida[]>;
  lineasSinDescarga(filtro: FiltroDeLineas): Promise<Filas.LineaLeida[]>;
  ventasAnuladas(filtro: FiltroDeVentas): Promise<Filas.VentaAnuladaLeida[]>;
  /** Lo vencido que salió autorizado en el período, por la fecha de la salida. */
  vencidosAutorizados(filtro: FiltroDeVentas): Promise<Filas.VencidoLeido[]>;
  pedidosPendientes(cajaId?: string): Promise<Filas.PedidoLeido[]>;
  documentosPorVentaAnulada(rango: Rango): Promise<Filas.DocumentoPorVentaAnuladaLeido[]>;
}

export interface ConsultasDeCajaParaReportes {
  cierres(filtro: Rango & { cajaId?: string | undefined }): Promise<Filas.CierreLeido[]>;
  movimientos(filtro: FiltroDeMovimientos): Promise<Filas.MovimientoLeido[]>;
  movimientosEnTransito(cajaId?: string): Promise<Filas.MovimientoLeido[]>;
  cobrosAnulados(rango: Rango): Promise<Filas.CobroAnuladoLeido[]>;
  abonosFueraDeOrden(rango: Rango): Promise<Filas.AbonoFueraDeOrdenLeido[]>;
  continuidad(anio: number): Promise<Filas.ContinuidadLeida[]>;
  documentosPorRevisar(anio: number): Promise<Filas.DocumentoPorRevisarLeido[]>;
}
