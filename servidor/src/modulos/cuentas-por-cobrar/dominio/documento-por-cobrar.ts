import { esDevolucionPorCobrar } from './clase-del-cargo.js';

export type OrigenDeDocumento =
  | 'libro_de_ventas'
  | 'saldo_inicial'
  | 'venta_de_control'
  | 'sin_auxiliar'
  | 'cheque_rechazado'
  | 'devolucion_de_venta';
export const CLASES_DE_DOCUMENTO = ['cargo', 'abono'] as const;
export const ESTADOS_DE_DOCUMENTO = ['vigente', 'anulado', 'sustituido'] as const;
export type ClaseDeDocumento = (typeof CLASES_DE_DOCUMENTO)[number];
export type EstadoDeDocumento = (typeof ESTADOS_DE_DOCUMENTO)[number];

/** Un documento de la cartera de clientes: un cargo (sube lo que el cliente debe) o un abono (lo baja). Dinero en centavos. */
export interface DocumentoPorCobrar {
  id: string;
  origen: OrigenDeDocumento;
  /** El documento de Libro de ventas; nulo en lo que no viene de él. */
  documentoId: string | null;
  clase: ClaseDeDocumento;
  tipo: string;
  clienteId: string;
  serie: string | null;
  numero: string;
  documentoAfectadoId: string | null;
  fechaEmision: string;
  /**
   * Desde cuándo cuenta, si no es su emisión: lo que entró desde la bandeja «Por cobrar sin cartera» y la factura que
   * volvió a cubrir comprobantes de otra factura anulada (VCJ-9).
   */
  ingresadoEl: string | null;
  /** Solo los cargos vencen. */
  vencimiento: string | null;
  totalCentavos: number;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  estado: EstadoDeDocumento;
  /** Solo lo devuelto de un cheque rechazado: la línea de la devolución de la que nació. */
  devolucionDeSaldoId?: string | null;
  /** Y el número del recibo de ese cheque, para nombrarlo. */
  reciboDeOrigen?: string | null;
}

type EntradaDeDocumento = Pick<DocumentoPorCobrar, 'fechaEmision' | 'ingresadoEl'>;

/** Desde qué día existe el documento en la cartera: su emisión o, si entró después, ese día. */
export const diaDeEntrada = ({ fechaEmision, ingresadoEl }: EntradaDeDocumento): string => ingresadoEl ?? fechaEmision;

/**
 * La fecha con que cuenta lo que nace de un cobro o de una nota recibida (su aplicación y lo perdonado al cobrar): la del
 * hecho o, si es anterior, el día de entrada del último documento que toca. Hasta entonces ese dinero es saldo a favor.
 */
export function fechaDeEfecto(fechaDelHecho: string, ...documentos: readonly EntradaDeDocumento[]): string {
  return documentos.map(diaDeEntrada).reduce((mayor, dia) => (dia > mayor ? dia : mayor), fechaDelHecho);
}

/** Por qué no se puede antes de `minima`, si es el día en que algo entró a la cartera después de emitido. */
export function porqueNoAntes(
  minima: string,
  documentos: ReadonlyArray<EntradaDeDocumento & Pick<DocumentoPorCobrar, 'clase'>>,
): string | null {
  const ingresado = documentos.find(({ ingresadoEl }) => ingresadoEl === minima);
  if (!ingresado) return null;
  const que = ingresado.clase === 'cargo' ? 'la factura' : 'el saldo a favor';
  return `${que} entró a la cartera el ${minima.split('-').reverse().join('/')}`;
}

type NombreDeDocumento = Pick<DocumentoPorCobrar, 'serie' | 'numero' | 'reciboDeOrigen'> & { tipo?: string };

/**
 * Cómo se nombra el documento en los mensajes: `A-123` o solo el número; lo devuelto de un cheque rechazado dice qué es
 * y de qué recibo viene. Sin `tipo` da solo el número.
 */
export function etiquetaDe({ serie, numero, tipo, reciboDeOrigen }: NombreDeDocumento): string {
  if (tipo && esDevolucionPorCobrar({ tipo })) {
    return `Dinero devuelto ${numero}${reciboDeOrigen ? ` (recibo ${reciboDeOrigen})` : ''}`;
  }
  return serie ? `${serie}-${numero}` : numero;
}
