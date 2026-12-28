import type { PapelDeInterviniente } from '../../dominio/datos-de-planilla.js';
import type { Planilla, PlanillaId } from '../../dominio/planilla.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import type { FiltroDePlanillas, PlanillaDto } from '../dto/planilla.dto.js';

/** Guarda y recupera las planillas para modificarlas. La seguridad por empresa y grupo (RLS) limita lo que se ve. */
export interface RepositorioDePlanillas {
  buscar(id: PlanillaId): Promise<Planilla | null>;
  /**
   * Toma el candado de la planilla (consultivo y `for update`) hasta el fin de la transacción: calcular, ajustar, aprobar,
   * anular y volver a borrador de la misma planilla no corren a la vez (§3.7). No hace nada si la planilla no existe.
   */
  bloquear(id: PlanillaId): Promise<void>;
  agregar(planilla: Planilla): Promise<void>;
  /** Guarda el estado, los totales y las constancias de una planilla que ya existe. */
  guardar(planilla: Planilla): Promise<void>;
  /** Solo un borrador: la base lo exige; sus intervinientes se borran con ella. */
  eliminar(planilla: Planilla): Promise<void>;
  /** Deja libres las novedades que la planilla tomó, para que otra las tome. */
  liberarNovedades(planillaId: string): Promise<void>;
}

export interface ConsultasDePlanillas {
  listar(filtro: FiltroDePlanillas): Promise<PlanillaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
  obtener(planillaId: string): Promise<PlanillaDto>;
  /** El fin del último período de una ordinaria no anulada del grupo; `null` si no tiene ninguna. */
  ultimoPeriodoDelGrupo(grupoDePagoId: string): Promise<string | null>;
  /** La fecha más antigua, desde `desde`, con un día vigente y con gente anotado al grupo; `null` si no hay. */
  primerDiaAnotado(grupoDePagoId: string, desde: string | null): Promise<string | null>;
  /** ¿Hay una ordinaria no anulada del grupo con un período que se cruza con el dado? */
  hayOrdinariaQueSeCruza(grupoDePagoId: string, periodo: Periodo): Promise<boolean>;
  /** ¿Tiene la ordinaria una complementaria todavía en borrador o calculada? */
  hayComplementariaPendiente(originalId: string): Promise<boolean>;
}

/** Una persona que tocó la planilla y por qué (S1): quien aprueba no puede ser ninguna de ellas. */
export interface Intervencion {
  planillaId: string;
  usuarioId: string;
  papel: PapelDeInterviniente;
  referenciaId: string | null;
  localidadId: string | null;
}

export interface RegistroDeIntervinientes {
  /** Anota las intervenciones; repetir la misma no hace nada. */
  anotar(intervenciones: Intervencion[]): Promise<void>;
}
