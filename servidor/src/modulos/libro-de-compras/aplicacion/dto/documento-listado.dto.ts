import type { SituacionDePago } from '../../dominio/calculo-de-pago.js';
import type { FormaGuardada } from '../../dominio/pago-de-documento.js';
import type { RegimenDeIva } from '../../dominio/datos-fiscales-de-empresa.js';
import type { DestinoDeDocumento } from '../../dominio/destinos-de-documento.js';
import type { TipoDeDocumento, TipoDte } from '../../dominio/tipos-de-documento.js';

/** Los filtros de la lista de documentos; todos opcionales. */
export interface FiltroDeDocumentos {
  /** Cualquier fecha del mes del libro (`AAAA-MM-DD`): se filtra por ese mes. */
  periodo?: string;
  proveedorId?: string;
  /** `vigente` oculta los anulados, `anulado` solo los anulados y `todos` no filtra; sin dato, no filtra. */
  estado?: 'vigente' | 'anulado' | 'todos';
  destino?: DestinoDeDocumento;
  tipo?: TipoDeDocumento;
  /** Solo los recibos vigentes que todavía no tienen factura («Recibos sin factura»). */
  sinFactura?: boolean;
  /** Solo los documentos de «Compras ya pagadas» que estén así. */
  situacionDePago?: SituacionDePago;
}

/** Qué página de la lista se pide: de 1 en adelante, con hasta `limite` documentos. */
export interface PaginacionDeDocumentos {
  pagina: number;
  limite: number;
}

/** Cómo va el pago de un documento del destino propio; `forma` es nula mientras no se haya pagado. */
export interface PagoEnLaLista {
  situacion: SituacionDePago;
  forma: FormaGuardada | null;
}

/** Una fila de la lista; el dinero, como texto con dos decimales. */
export interface DocumentoListadoDto {
  id: string;
  tipo: TipoDeDocumento;
  tipoDte: TipoDte | null;
  proveedorId: string;
  nombreEmisor: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  fechaRecepcion: string;
  periodo: string;
  destino: DestinoDeDocumento;
  estado: 'vigente' | 'anulado';
  muestraEnReportesSat: boolean;
  /** Régimen de IVA de la empresa en el período del documento. */
  regimenIvaDeLaEmpresa: RegimenDeIva;
  documentoAfectadoId: string | null;
  total: string;
  /** Moneda de la factura; `total` y `retenido` están en quetzales. */
  moneda: string;
  /** El total de la factura en su moneda. */
  totalEnMoneda: string;
  /** Lo retenido al proveedor (la suma de las retenciones). */
  retenido: string;
  netoAPagar: string;
  /** El destino ya lo procesó. */
  procesado: boolean;
  puedeAnular: boolean;
  puedeEliminar: boolean;
  /** En un recibo, su factura vigente (`A-123`). */
  factura: string | null;
  /** La factura que llegó después de un recibo. */
  respaldaUnRecibo: boolean;
  /** Solo en «Compras ya pagadas»: si está pagada y con qué; ausente en los demás destinos y en las notas de crédito. */
  pago?: PagoEnLaLista;
}

export interface PaginaDeDocumentosDto {
  elementos: DocumentoListadoDto[];
  /** Cuántos documentos cumplen el filtro, sin contar la paginación. */
  total: number;
  pagina: number;
  limite: number;
}
