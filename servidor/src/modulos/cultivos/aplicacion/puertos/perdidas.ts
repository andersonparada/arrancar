import type { Perdida, PerdidaId } from '../../dominio/perdida.js';
import type { FiltrosDePerdidas, PerdidaDto } from '../dto/perdida.dto.js';

/** Guarda y recupera las pérdidas. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDePerdidas {
  /** La pérdida con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: PerdidaId): Promise<Perdida | null>;
  /** Guarda la pérdida y sus parcelas. */
  agregar(perdida: Perdida): Promise<void>;
  /** Guarda el acta y el soporte que documenta. */
  guardarActa(perdida: Perdida): Promise<void>;
  /** Guarda la anulación (lo único que cambia de una pérdida registrada). */
  guardarAnulacion(perdida: Perdida): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos con el dinero completo (el caso de uso lo recorta). */
export interface ConsultasDePerdidas {
  listar(filtros: FiltrosDePerdidas): Promise<PerdidaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(perdidaId: string): Promise<PerdidaDto>;
}
