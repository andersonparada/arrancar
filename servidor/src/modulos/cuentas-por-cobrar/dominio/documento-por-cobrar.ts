export type OrigenDeDocumento = 'libro_de_ventas' | 'saldo_inicial' | 'venta_de_control' | 'sin_auxiliar';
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
  /** Solo los cargos vencen. */
  vencimiento: string | null;
  totalCentavos: number;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  estado: EstadoDeDocumento;
}

/** Cómo se nombra el documento en los mensajes: `A-123` o solo el número. */
export function etiquetaDe({ serie, numero }: Pick<DocumentoPorCobrar, 'serie' | 'numero'>): string {
  return serie ? `${serie}-${numero}` : numero;
}
