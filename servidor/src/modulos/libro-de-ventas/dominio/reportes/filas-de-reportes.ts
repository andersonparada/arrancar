import type { ReglaDeRetencion } from '../retenciones/reglas-de-retencion.js';
import type { TipoDte } from '../tipos-de-documento.js';

/** Todo el dinero de estas filas está en centavos enteros y con signo (la nota de crédito resta). */

/** Un mes del débito fiscal: las bases por rubro y el IVA por clase de documento (§14.1). */
export interface DebitoDelMes {
  periodo: string;
  bienes: number;
  servicios: number;
  exentoYNoAfecto: number;
  exportacion: number;
  debitoDeFacturas: number;
  debitoDeNotasDeDebito: number;
  /** Negativo: resta del débito. */
  debitoDeNotasDeCredito: number;
  debitoFiscal: number;
}

export const DINERO_DEL_DEBITO = [
  'bienes',
  'servicios',
  'exentoYNoAfecto',
  'exportacion',
  'debitoDeFacturas',
  'debitoDeNotasDeDebito',
  'debitoDeNotasDeCredito',
  'debitoFiscal',
] as const;

export type EstadoDeRetencionDelReporte = 'con_constancia' | 'descontada_sin_constancia' | 'esperada';

/** Una retención vigente aplicada a un mes, con su constancia si la tiene. */
export interface RetencionDelReporte {
  periodoDeAplicacion: string;
  clienteId: string;
  cliente: string;
  nitDelCliente: string | null;
  regla: ReglaDeRetencion;
  impuesto: 'iva' | 'isr';
  /** De dónde salió; la factura especial no entra en el crédito del libro. */
  origen: string;
  documento: string | null;
  /** La de la factura o la del documento de saldo inicial. */
  fechaDelDocumento: string | null;
  constancia: string | null;
  fechaDeLaConstancia: string | null;
  estado: EstadoDeRetencionDelReporte;
  base: number;
  monto: number;
}

/** Una retención que el cliente ya descontó del pago y de la que falta la constancia. */
export interface RetencionSinConstancia {
  clienteId: string;
  cliente: string;
  nitDelCliente: string | null;
  descontadaEn: string;
  monto: number;
}

export interface VentaDeCliente {
  clienteId: string | null;
  nit: string;
  cliente: string;
  documentos: number;
  ventas: number;
  /** Negativo. */
  notasDeCredito: number;
  ventasNetas: number;
  ivaNeto: number;
  totalNeto: number;
}

export interface VentaDeConcepto {
  concepto: string;
  tipo: 'bien' | 'servicio';
  lineas: number;
  base: number;
  iva: number;
  total: number;
}

/** Una línea vendida con el concepto de sistema «Venta de activo fijo». */
export interface VentaDeActivoFijo {
  documentoId: string;
  fecha: string;
  tipoDte: TipoDte | null;
  serie: string | null;
  numero: string;
  nit: string;
  cliente: string;
  descripcion: string | null;
  base: number;
  iva: number;
  total: number;
  /** Cuentas por cobrar o Bancos ya recibieron la venta en su destino. */
  procesadoEnDestino: boolean;
}
