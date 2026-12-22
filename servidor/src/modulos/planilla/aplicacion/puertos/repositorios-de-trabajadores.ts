import type { Condicion, CondicionId } from '../../dominio/condicion.js';
import type { RelacionId, RelacionLaboral, UbicacionDeRelacion } from '../../dominio/relacion-laboral.js';
import type { Trabajador, TrabajadorId } from '../../dominio/trabajador.js';

/** Guarda y recupera las fichas para modificarlas. La seguridad por empresa y alcance (RLS) limita lo que se ve. */
export interface RepositorioDeTrabajadores {
  buscar(id: TrabajadorId): Promise<Trabajador | null>;
  agregar(trabajador: Trabajador): Promise<void>;
  /** Guarda lo cambiado; la persona y la declaración de mayoría de edad no se reescriben. */
  guardar(trabajador: Trabajador): Promise<void>;
  /** Solo después de eliminar sus condiciones y relaciones. */
  eliminar(trabajador: Trabajador): Promise<void>;
}

export interface RepositorioDeRelaciones {
  buscar(id: RelacionId): Promise<RelacionLaboral | null>;
  /** La relación sin fecha de fin de la persona, si la tiene. */
  vigenteDe(trabajadorId: string): Promise<RelacionLaboral | null>;
  /** La última relación de la persona (por fecha de inicio). */
  ultimaDe(trabajadorId: string): Promise<RelacionLaboral | null>;
  agregar(relacion: RelacionLaboral): Promise<void>;
  guardar(relacion: RelacionLaboral): Promise<void>;
  /** Copia la localidad y el grupo a todas las relaciones y los descuentos de la persona (el alcance sigue a la condición vigente). */
  ubicarTodasDe(trabajadorId: string, ubicacion: UbicacionDeRelacion): Promise<void>;
  eliminarTodasDe(trabajadorId: string): Promise<void>;
  /**
   * Pone la fecha, el grupo y la localidad de sus condonaciones y reintegros sin tomar (§37.18). `liquidaFuera`: la empresa
   * liquida fuera de Arrancar, así que lo de una relación anterior lo toma la planilla de la nueva.
   */
  ubicarNovedadesDe(trabajadorId: string, liquidaFuera: boolean): Promise<void>;
  /** ¿Le queda una condonación o un reintegro por aplicar? También de grupos que quien pregunta no ve. */
  hayNovedadesDeDescuentosPendientes(trabajadorId: string): Promise<boolean>;
}

export interface RepositorioDeCondiciones {
  buscar(id: CondicionId): Promise<Condicion | null>;
  /** La condición sin fecha de fin de la relación, si la tiene. */
  vigenteDe(relacionId: string): Promise<Condicion | null>;
  /** La última condición de la relación (la de fecha más reciente), vigente o no. */
  ultimaDe(relacionId: string): Promise<Condicion | null>;
  /** La condición que termina justo antes de esta (la anterior en el tiempo), si la hay. */
  anteriorA(condicion: Condicion): Promise<Condicion | null>;
  /** ¿Hay alguna condición con fecha posterior a la de esta, en la misma relación? */
  haySiguienteA(condicion: Condicion): Promise<boolean>;
  agregar(condicion: Condicion): Promise<void>;
  /** Guarda lo cambiado y reemplaza los conceptos por los de la condición. */
  guardar(condicion: Condicion): Promise<void>;
  /**
   * Guarda solo `vigente_hasta`: cerrar o reabrir una condición que ya tiene recibos no reescribe sus conceptos, que la
   * base protege.
   */
  guardarVigencia(condicion: Condicion): Promise<void>;
  eliminar(condicion: Condicion): Promise<void>;
  /** Guarda solo `fecha_de_envio_a_dgt`: es lo único que cambia en una condición que ya tiene recibos. */
  guardarEnvioADgt(condicion: Condicion): Promise<void>;
  eliminarTodasDe(trabajadorId: string): Promise<void>;
}
