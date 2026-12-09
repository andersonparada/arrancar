import type { RenglonDePresupuesto, RenglonDePresupuestoId } from '../../dominio/renglon-de-presupuesto.js';
import type { FilaDePresupuestoDto, RenglonDePresupuestoDto } from '../dto/presupuesto.dto.js';

/** Guarda y recupera los renglones del presupuesto de un ciclo. */
export interface RepositorioDePresupuesto {
  buscar(id: RenglonDePresupuestoId): Promise<RenglonDePresupuesto | null>;
  agregar(renglones: readonly RenglonDePresupuesto[]): Promise<void>;
  guardar(renglon: RenglonDePresupuesto): Promise<void>;
  eliminar(id: RenglonDePresupuestoId): Promise<void>;
  /** Los renglones del ciclo, en el orden en que se muestran (mes y concepto). */
  deCiclo(cicloId: string): Promise<RenglonDePresupuesto[]>;
}

/** Lecturas para pantallas. */
export interface ConsultasDePresupuesto {
  listar(cicloId: string): Promise<RenglonDePresupuestoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  obtener(renglonId: string): Promise<RenglonDePresupuestoDto>;
  /** Todos los renglones de todos los ciclos, para el Excel. */
  filasParaExcel(): Promise<FilaDePresupuestoDto[]>;
}

/** Comprueba que lo que el renglón nombra existe en la empresa (siempre por su RLS). */
export interface ReferenciasDePresupuesto {
  rubroExiste(rubroId: string): Promise<boolean>;
  tipoDeLaborExiste(tipoDeLaborId: string): Promise<boolean>;
  articuloExiste(articuloId: string): Promise<boolean>;
}
