import type { CuotaDeRenta, CuotaDeRentaId } from '../../dominio/cuota-de-renta.js';
import type { CuotaDeLaListaDto, CuotaDeRentaDto, FiltrosDeCuotas } from '../dto/cuota.dto.js';

/**
 * Guarda y recupera las cuotas de renta. Se escriben dentro de la transacción del contrato, que ya se cargó con su
 * alcance por localidad; para una cuota sola, `buscarBloqueando` la une al contrato, así que un operador sin esa
 * localidad no la encuentra.
 */
export interface RepositorioCuotas {
  /** Con la fila (y antes su contrato) bloqueada hasta el final de la transacción; `null` si no existe o no se ve. */
  buscarBloqueando(id: CuotaDeRentaId): Promise<CuotaDeRenta | null>;
  agregar(cuotas: CuotaDeRenta[]): Promise<void>;
  guardar(cuota: CuotaDeRenta): Promise<void>;
  /** Todas las cuotas del contrato, en orden. */
  todasDelContrato(contratoId: string): Promise<CuotaDeRenta[]>;
  /** Quita estas cuotas (las pendientes que se reemplazan al editar la renta). */
  quitar(cuotas: CuotaDeRenta[]): Promise<void>;
}

/** Un contrato vigente cuyo calendario llega a poco menos del horizonte. */
export interface CalendarioPorExtender {
  contratoId: string;
}

/** Lecturas para pantallas: datos planos y siempre unidos al contrato, que filtra por empresa y localidad. */
export interface ConsultasCuotas {
  /** Las cuotas del contrato, en orden. */
  delContrato(contratoId: string): Promise<CuotaDeRentaDto[]>;
  /** Las que el operador ve, por vencimiento y número. */
  listar(filtros: FiltrosDeCuotas): Promise<CuotaDeLaListaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(cuotaId: string): Promise<CuotaDeRentaDto>;
  /** Cuántas cuotas documentadas tiene el contrato y cuántas pendientes vencieron antes de `hoy`. */
  conteoDelContrato(contratoId: string, hoy: string): Promise<{ documentadas: number; vencidas: number }>;
  /**
   * Los contratos vigentes con renta periódica, sin fecha de fin o con prórroga automática, cuyo calendario termina
   * antes de `limite`.
   */
  calendariosPorExtender(limite: string): Promise<CalendarioPorExtender[]>;
}
