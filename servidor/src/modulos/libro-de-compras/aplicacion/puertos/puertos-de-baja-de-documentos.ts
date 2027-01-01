import type { CausaDeAnulacion } from '../../dominio/baja-de-documento.js';
import type { DocumentoDeCompra } from '../../dominio/documento-de-compra.js';
import type { MotivoSinCredito, TipoDeNota } from '../../dominio/tipos-de-documento.js';
import type { DocumentoQueModificaDto } from '../dto/documento-ficha.dto.js';
import type {
  FiltroDeDocumentos,
  PaginaDeDocumentosDto,
  PaginacionDeDocumentos,
} from '../dto/documento-listado.dto.js';

/** Una nota de crédito (rebaja) o de débito (aumenta) de una factura; el total, en centavos. */
export interface NotaDeFactura {
  id: string;
  tipo: TipoDeNota;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  total: number;
  estado: 'vigente' | 'anulado';
}

/** Un documento del otro lado del par recibo-factura. */
export interface DocumentoDelRespaldo {
  id: string;
  /** `A-123`. */
  etiqueta: string;
}

/** Si el documento es un recibo con factura o la factura de un recibo (FAC-LLEGA). */
export interface RespaldoDelDocumento {
  /** En un recibo, su factura vigente. */
  factura: DocumentoDelRespaldo | null;
  /** En una factura vigente, los recibos que respalda. */
  recibos: DocumentoDelRespaldo[];
  /** Alguna factura, vigente o anulada, apunta a este documento: no se elimina. */
  tuvoFacturas: boolean;
}

/** Un documento ya guardado: lo registrado más su estado, lo que dijo el destino y las notas que lo rebajan. */
export interface DocumentoGuardado {
  documento: DocumentoDeCompra;
  estado: 'vigente' | 'anulado';
  /** Cuándo se registró: una declaración posterior de su período lo incluyó. */
  creadoEn: Date;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  /** Nombre de quien anuló; `null` si no se pudo leer el usuario. */
  anuladoPorNombre: string | null;
  motivoDeAnulacion: string | null;
  causaDeAnulacion: CausaDeAnulacion | null;
  procesadoEnDestinoEn: Date | null;
  notas: NotaDeFactura[];
  /** Solo en una nota: el motivo sin crédito de la factura que corrige (derivado, no se guarda en la nota). */
  motivoDeLaFactura: MotivoSinCredito | null;
  /** Solo en una nota: la factura que corrige (del libro o del sistema anterior). */
  documentoQueModifica: DocumentoQueModificaDto | null;
  respaldo: RespaldoDelDocumento;
  /** Alguna vez tuvo un pago o una devolución, aunque esté quitado: no se elimina. */
  tuvoPagos: boolean;
}

export interface AnulacionDeDocumento {
  anuladoPor: string;
  motivo: string;
  causa: CausaDeAnulacion;
}

/** Lee y cambia el estado de documentos ya guardados; RLS limita todo a la empresa de la transacción. */
export interface RepositorioDeDocumentosGuardados {
  /** Con `bloquear`, la fila queda bloqueada hasta el fin de la transacción (anular, eliminar, procesar). */
  buscar(id: string, bloquear: boolean): Promise<DocumentoGuardado | null>;
  /** Pasa a `anulado` con su fecha, usuario, causa y motivo; sus únicos quedan libres (índices parciales). */
  anular(id: string, anulacion: AnulacionDeDocumento): Promise<void>;
  /** Borra el documento; sus líneas y retenciones se van en cascada. */
  eliminar(id: string): Promise<void>;
  /** Fija `procesado_en_destino_en` al momento actual o lo limpia. */
  marcarProcesado(id: string, procesado: boolean): Promise<void>;
}

/** La lista de documentos de la empresa, del período más reciente al más antiguo. */
export interface ConsultasDeListaDeDocumentos {
  listar(filtro: FiltroDeDocumentos, paginacion: PaginacionDeDocumentos): Promise<PaginaDeDocumentosDto>;
}
