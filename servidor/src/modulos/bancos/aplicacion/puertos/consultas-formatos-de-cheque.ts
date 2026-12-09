import type { FormatoDeChequeGuardadoDto } from '../dto/formato-de-cheque.dto.js';

/** Lecturas de lo guardado: datos planos, con cuántas chequeras usan cada formato (lo derivado lo agrega `PresentadorDeFormatos`). */
export interface ConsultasFormatosDeCheque {
  /** Los formatos de la cuenta, por nombre. */
  listar(): Promise<FormatoDeChequeGuardadoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la cuenta. */
  obtener(formatoId: string): Promise<FormatoDeChequeGuardadoDto>;
}
