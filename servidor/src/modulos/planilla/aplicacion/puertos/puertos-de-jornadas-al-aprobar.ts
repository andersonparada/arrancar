import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

export type PendienteDeJornada = 'sin_repartir' | 'sin_repartir_anterior' | 'sin_calcular';

/** Una jornada que la planilla todavía no paga (§39.12). */
export interface JornadaPendiente {
  jornadaId: string;
  cuadrilla: string;
  fecha: string;
  personas: number;
  pendiente: PendienteDeJornada;
}

export type AlAprobarSinRepartir = 'bloquear' | 'avisar';

export interface JornadasAlAprobar {
  /** Lo pendiente de la planilla, se vea o no la localidad de la jornada. */
  pendientes(planillaId: string): Promise<JornadaPendiente[]>;
  /** Las pendientes que el usuario ve por su alcance. */
  visibles(jornadaIds: string[]): Promise<Set<string>>;
  alAprobarSinRepartir(operador: ContextoEmpresa): Promise<AlAprobarSinRepartir>;
}
