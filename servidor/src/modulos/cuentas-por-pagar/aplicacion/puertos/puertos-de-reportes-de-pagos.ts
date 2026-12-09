import type { FormaDePago } from '../../dominio/pagos.js';
import type { PaginacionDeDocumentos } from './puertos-de-consultas.js';

/** Qué pagos entran en R6 según su estado. */
export type EstadoPedidoDePagos = 'vigentes' | 'anulados' | 'todos';

/** Los filtros de R6 ya con sus omisiones. `desde` y `hasta` son inclusivos (`AAAA-MM-DD`). */
export interface FiltroDePagosRealizados {
  empresaId: string;
  desde: string;
  hasta: string;
  proveedorId?: string;
  forma?: FormaDePago;
  cuentaBancariaId?: string;
  estado: EstadoPedidoDePagos;
  /** Solo los pagos con fecha posterior al día en que se registraron. */
  posfechados: boolean;
  /** Solo las líneas cuyo documento registró o autorizó quien registró el pago. */
  mismaPersona: boolean;
}

/** Una línea de un pago: lo que entregó a un cargo. El dinero va como texto de dos decimales. */
export interface LineaDePagoRealizado {
  pagoId: string;
  numeroDelPago: string;
  fecha: string;
  forma: FormaDePago;
  /** El cheque o la nota de Bancos, o el recibo en nota ligada, apertura y efectivo. */
  documentoBancario: string | null;
  cuenta: string | null;
  proveedorId: string;
  proveedorNombre: string;
  contrasena: string;
  documentoId: string;
  serie: string | null;
  numeroDelDocumento: string;
  /** La moneda del documento pagado: `monto`, `retencionDescontada` y `cubre` están en ella. */
  moneda: string;
  monto: string;
  retencionDescontada: string;
  cubre: string;
  /** La moneda de la cuenta de la que salió el pago y lo que salió por este documento, en ella. */
  monedaDeLaCuenta: string;
  montoPagado: string;
  /** Lo liquidado de este documento en quetzales (el equivalente que se guardó al pagar). */
  montoEnQuetzales: string;
  /** Quien ingresó el documento en Libro de compras. */
  registroElDocumento: string | null;
  /** Quien lo completó, si es otra persona. */
  completoElDocumento: string | null;
  autorizoElDocumento: string | null;
  registroElPago: string | null;
  misma: boolean;
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

/** Las sumas de R6 por forma y estado del pago. */
export interface TotalDePagosPorForma {
  forma: FormaDePago;
  estado: 'vigente' | 'anulado';
  /** La moneda de los documentos pagados: no se suma una moneda con otra. */
  moneda: string;
  lineas: number;
  monto: string;
  retencion: string;
  /** Lo liquidado en quetzales (el equivalente guardado en cada línea). */
  montoEnQuetzales: string;
}

export interface PaginaDePagosRealizados {
  filas: LineaDePagoRealizado[];
  /** Todas las líneas que cumplen el filtro, no solo las de la página. */
  total: number;
  totales: TotalDePagosPorForma[];
}

export interface FiltroDeChequesPosfechados {
  empresaId: string;
  corte: string;
  proveedorId?: string;
  cuentaBancariaId?: string;
}

/** Un cheque entregado hasta el corte cuya fecha es posterior: ya se dio pero aún no rebaja el pasivo (R7). */
export interface ChequePosfechado {
  pagoId: string;
  numeroDelPago: string;
  fecha: string;
  cuentaBancariaId: string | null;
  cuenta: string | null;
  numeroDeCheque: string | null;
  proveedorId: string;
  proveedorNombre: string;
  /** La moneda de los cargos que paga; el cheque mismo es siempre en quetzales (Bancos no admite posfechados en otra). */
  monedaDeLosCargos: string;
  /** En quetzales y centavos, lo que sale de la cuenta, para sumarlo por cuenta y por semana. */
  montoCentavos: number;
  /** Bancos ya lo concilió: se pagó a la vista. */
  cobrado: boolean;
  /** Año y mes de la conciliación autorizada que lo marcó antes de su fecha; nulo si no. */
  cobradoEn: { anio: number; mes: number } | null;
}

/** Las consultas de los reportes de pagos: R6 y R7. */
export interface ConsultasDeReportesDePagos {
  pagosRealizados(
    filtro: FiltroDePagosRealizados,
    pagina: PaginacionDeDocumentos | null,
  ): Promise<PaginaDePagosRealizados>;
  chequesPosfechados(filtro: FiltroDeChequesPosfechados): Promise<ChequePosfechado[]>;
}
