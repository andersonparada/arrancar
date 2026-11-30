import type { CorteDeTarjeta } from '../../dominio/corte-de-tarjeta.js';
import type { CorteDeTarjetaDto } from '../dto/corte-de-tarjeta.dto.js';

/** Guarda los cortes; la seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDeCortes {
  /** La busca y la bloquea hasta el fin de la transacción. */
  bloquear(id: string): Promise<CorteDeTarjeta | null>;
  buscar(id: string): Promise<CorteDeTarjeta | null>;
  agregar(corte: CorteDeTarjeta): Promise<void>;
  guardar(corte: CorteDeTarjeta): Promise<void>;
  eliminar(id: string): Promise<void>;
}

/** Lecturas de los cortes. */
export interface ConsultasDeCortes {
  /** Del más reciente al más antiguo. */
  listar(cuentaBancariaId: string): Promise<CorteDeTarjetaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(corteId: string): Promise<CorteDeTarjetaDto>;
  /** Si la tarjeta ya tiene otro corte en ese mes (no cuenta `excluirId`, el que se corrige). */
  hayDelMes(cuentaBancariaId: string, periodo: { anio: number; mes: number }, excluirId?: string): Promise<boolean>;
  /** El id de la conciliación que usa el corte; `null` si no la tiene. */
  conciliacionDe(corteId: string): Promise<string | null>;
  /** El corte más antiguo con fecha posterior a `despuesDe` (o el primero si es `null`): el que toca conciliar. */
  siguienteDespuesDe(cuentaBancariaId: string, despuesDe: string | null): Promise<CorteDeTarjetaDto | null>;
}

export type CortesDeTarjeta = RepositorioDeCortes & ConsultasDeCortes;
