/** Lo que la API de Ventas y cobros devuelve; el dinero viaja como texto con dos decimales. */

export type ClaseDeDocumento = 'cargo' | 'abono';
export type EstadoDeDocumento = 'vigente' | 'anulado' | 'sustituido';
export type OrigenDeDocumento =
  'libro_de_ventas' | 'saldo_inicial' | 'venta_de_control' | 'sin_auxiliar' | 'cheque_rechazado';

/** De qué rechazo nació lo que el cliente debe por un dinero que ya se le había devuelto. */
export interface OrigenDeLoDevuelto {
  cobroId: string;
  recibo: string;
  cheque: string | null;
  devolucionId: string;
}

export interface DocumentoPorCobrar {
  id: string;
  origen: OrigenDeDocumento;
  documentoId: string | null;
  clase: ClaseDeDocumento;
  tipo: string;
  clienteId: string;
  clienteNombre: string;
  serie: string | null;
  numero: string;
  /** Solo en lo devuelto de un cheque rechazado: el recibo que se rechazó. */
  reciboDeOrigen?: string | null;
  /** Lo mismo con sus datos para enlazarlos; solo llega en la ficha. */
  loDevuelto?: OrigenDeLoDevuelto | null;
  documentoAfectadoId: string | null;
  fechaEmision: string;
  /** El día en que entró desde «Por cobrar sin cartera»; nulo en los demás. */
  ingresadoEl: string | null;
  vencimiento: string | null;
  total: string;
  /** En un cargo, lo cobrado o rebajado; en un abono, lo que ya aplicó a cargos. */
  aplicado: string;
  /** En un cargo, lo que falta cobrar; en un abono, lo que le queda libre. */
  saldo: string;
  /** Solo en un saldo inicial: lo cobrado o rebajado antes de la fecha de inicio. */
  rebajadoAntesDelInicio?: string | null;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  estado: EstadoDeDocumento;
  vencido: boolean;
}

export interface PaginaDeDocumentos {
  elementos: DocumentoPorCobrar[];
  total: number;
  pagina: number;
  limite: number;
}

/** Los filtros que entiende el servidor; lo que falta es «todos». */
export interface ConsultaDeDocumentos {
  clienteId?: string;
  clase?: ClaseDeDocumento;
  estado: EstadoDeDocumento | 'todos';
  soloVencidos?: boolean;
  conSaldo?: boolean;
  sinContrasena?: boolean;
  pagina: number;
  limite: number;
  [clave: string]: string | number | boolean | undefined;
}

export interface CambioDeVencimiento {
  documento: DocumentoPorCobrar;
  avisos: string[];
}

export interface DatosDeContrasena {
  documentoIds: string[];
  numero: string;
  fecha: string;
  fechaProbableDePago: string | null;
}

/** Las condiciones de crédito de un cliente en la empresa activa; `null` en días es el plazo por omisión. */
export interface CondicionesDeCredito {
  clienteId: string;
  diasDeCredito: number | null;
  limiteDeCredito: string | null;
  mesesPorOmision: number;
}

export interface CambioDeCondiciones {
  diasDeCredito: number | null;
  limiteDeCredito: string | null;
}
