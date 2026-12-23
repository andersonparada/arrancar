import type {
  DocumentoEnLaMuestra,
  MuestraDeRegistros,
  RetencionEnLaMuestra,
} from '../../dominio/errores-de-fecha-de-inicio.js';

/** Lo que un cambio de la fecha de inicio dejaría mal en el libro; RLS limita todo a la empresa de la transacción. */
export interface RegistrosPorFechaDeInicio {
  /** Los que salen en el libro (vigentes o anulados por el emisor) emitidos antes de la fecha; `primera` es el más antiguo. */
  documentosAntesDe(fecha: string): Promise<{ cantidad: number; primera: string | null }>;
  /** Las notas vigentes sobre facturas del sistema anterior emitidas desde la fecha. */
  notasConFacturaDesde(fecha: string): Promise<MuestraDeRegistros<DocumentoEnLaMuestra>>;
  /** Las retenciones vigentes de saldo inicial de documentos fechados desde la fecha. */
  retencionesDeSaldoInicialDesde(fecha: string): Promise<MuestraDeRegistros<RetencionEnLaMuestra>>;
}
