import type { ClaseFiscal, TipoDeLinea } from '../../dominio/calculo-de-lineas.js';
import type { DestinoSolicitado } from '../../dominio/destino-del-documento.js';
import type { TipoDeIdentificacion } from '../../dominio/receptor.js';
import type { FacturaAnteriorEscrita } from '../../dominio/reglas-de-notas.js';
import type { TipoDeDocumento, TipoDte } from '../../dominio/tipos-de-documento.js';

/** Una línea tal como la manda el cliente: el dinero va como texto y el total incluye el IVA. */
export interface SolicitudDeLineaDeVenta {
  conceptoDeIngresoId: string;
  /** Sin dato, el del concepto de ingreso. */
  tipo: TipoDeLinea | null;
  /** Sin dato, `gravada`. */
  claseFiscal: ClaseFiscal | null;
  descripcion: string | null;
  total: string;
  otrosImpuestos: string | null;
}

/** Cómo se liquida un documento sin destino (§24.10-L): la clase sin validar y el dinero como texto. */
export interface SolicitudDeLiquidacion {
  clase: string;
  monto: string;
  cuentaBancariaId?: string | null;
  referencia?: string | null;
  motivoSinContraprestacion?: string | null;
  motivo?: string | null;
}

/** Lo que el cliente manda al registrar un documento de venta: nada viene calculado. */
export interface SolicitudDeDocumentoDeVenta {
  /** Familia fiscal; opcional si llega `tipoDte`, y entonces debe coincidir con él. */
  tipo: TipoDeDocumento | null;
  /** Código de la SAT; obligatorio con FEL (`autorizacionFel`). */
  tipoDte: TipoDte | null;
  clienteId: string | null;
  tipoDeIdentificacion: TipoDeIdentificacion | null;
  nitReceptor: string | null;
  nombreReceptor: string | null;
  serie: string | null;
  numero: string;
  autorizacionFel: string | null;
  localidadId: string | null;
  fechaEmision: string;
  /** El día de la entrega de la venta: si es de un mes anterior, el IVA queda en ese mes. */
  fechaDelImpuesto?: string | null;
  /** Por qué el IVA queda en un mes que no es el que se esperaba. */
  motivoDelImpuesto?: string | null;
  /** «Sí, es de estas ventas ya anotadas sin factura». */
  ventasAnotadas?: string[] | null;
  /** «No, es otra venta». */
  esOtraVenta?: boolean;
  /** Las ventas anotadas son las pequeñas del día (D1-i). */
  facturaDelDia?: boolean;
  /** Por qué cubre varios días o no cuadra con las ventas. */
  motivoDeLaFacturaDelDia?: string | null;
  documentoAfectadoId: string | null;
  facturaAnterior: FacturaAnteriorEscrita | null;
  destino: DestinoSolicitado;
  /** El IVA que dice el DTE, si se quiere ajustar el calculado (hasta `max(5, líneas)` centavos de diferencia). */
  ivaDelDte: string | null;
  observaciones: string | null;
  lineas: SolicitudDeLineaDeVenta[];
  /** Solo en un documento sin destino: cómo se liquida. Sin dato, queda sin liquidar. */
  liquidacion?: SolicitudDeLiquidacion[] | null;
  /** Confirmación expresa, con su motivo, de lo que advierte el dominio (`fesp_a_persona_juridica`); sin advertencia no hace nada. */
  confirmar?: { motivo: string } | null;
  /** La factura dice un tipo que no es el del régimen del mes y quien registra confirma que así es. */
  tipoConfirmado?: boolean;
  /** La fila de la bandeja de la SAT de la que sale el documento; solo la pone el servidor, nunca el cliente. */
  dteEmitidoId?: string | null;
  /** La venta que lo registra; solo la pone la orden del servidor, nunca el cliente. */
  moduloDeOrigen?: 'cuentas-por-cobrar' | null;
}

/** Lo contestado sobre las ventas ya anotadas sin factura, y el mes del impuesto. */
export type RespuestaSobreLasVentas = Pick<
  SolicitudDeDocumentoDeVenta,
  | 'ventasAnotadas'
  | 'esOtraVenta'
  | 'facturaDelDia'
  | 'motivoDeLaFacturaDelDia'
  | 'fechaDelImpuesto'
  | 'motivoDelImpuesto'
>;

export interface PeticionDeAnulacionDeVenta {
  documentoId: string;
  causa: string;
  motivo: string;
  /** La fecha de la anulación en la SAT; sin dato, hoy. */
  fechaDeAnulacion?: string | null;
  /** Qué hacer con lo recibido de contado; sin dato, la anulación queda «por clasificar» en esa parte. */
  liquidacion?: {
    destinoDelDinero: 'devolver' | 'saldo_a_favor';
    cuentaBancariaId?: string | null;
    referencia?: string | null;
  } | null;
}
