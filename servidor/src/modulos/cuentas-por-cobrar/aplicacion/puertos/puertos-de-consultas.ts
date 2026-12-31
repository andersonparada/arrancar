import type { ClaseDeDocumento, DocumentoPorCobrar, EstadoDeDocumento } from '../../dominio/documento-por-cobrar.js';

/** Un documento con lo que se calcula al leerlo: el cliente, lo aplicado y el saldo (nunca se guardan). */
export interface FilaDeDocumento {
  documento: DocumentoPorCobrar;
  clienteNombre: string;
  /** En un cargo, lo cobrado o rebajado; en un abono, lo que ya aplicó a cargos. */
  aplicadoCentavos: number;
  /** En un cargo, lo que falta cobrar; en un abono, lo que le queda libre. */
  saldoCentavos: number;
  /** Solo en un saldo inicial: lo que ya venía cobrado o rebajado cuando se cargó. */
  rebajadoAntesCentavos?: number | null;
}

/** De qué cheque y de qué devolución nació un cargo por lo devuelto. */
export interface OrigenDeLoDevuelto {
  cobroId: string;
  recibo: string;
  cheque: string | null;
  devolucionId: string;
}

export interface FiltroDeDocumentos {
  clienteId?: string;
  clase?: ClaseDeDocumento;
  /** `vigente` por omisión; `todos` trae también lo anulado y lo sustituido. */
  estado: EstadoDeDocumento | 'todos';
  /** Los cargos vigentes con saldo cuyo vencimiento ya pasó. */
  soloVencidos?: boolean;
  conSaldo?: boolean;
  sinContrasena?: boolean;
}

export interface PaginacionDeDocumentos {
  pagina: number;
  limite: number;
}

export interface ConsultasDeDocumentos {
  listar(
    filtro: FiltroDeDocumentos,
    paginacion: PaginacionDeDocumentos,
    hoy: string,
  ): Promise<{ filas: FilaDeDocumento[]; total: number }>;
  buscar(id: string): Promise<FilaDeDocumento | null>;
  /** Todos los saldos iniciales vigentes del cliente que aún deben, del más antiguo al más nuevo, sin tope. */
  saldosInicialesConSaldo(clienteId: string): Promise<FilaDeDocumento[]>;
  /** Nulo si el documento no nació de un cheque rechazado. */
  origenDeLoDevuelto(documentoId: string): Promise<OrigenDeLoDevuelto | null>;
  /** Los cargos vigentes de ese documento de Libro de ventas, del más antiguo al más nuevo, sin bloquear. */
  cargosVigentesDelDocumento(documentoId: string): Promise<FilaDeDocumento[]>;
  /** Algo de sus cargos se cobró con dinero que entró en un mes posterior al de `fecha` (`AAAA-MM-DD`). */
  cobradoDespuesDelMes(documentoId: string, fecha: string): Promise<boolean>;
}
