import type { ImportesDePlanilla } from '../../dominio/costo-de-planilla.js';

/** Una labor vigente de una tarjeta del día, como la necesita el costo de la planilla. */
export interface LaborConCosto {
  id: string;
  laborDelDiaId: string;
  cicloId: string;
  localidadId: string;
  parcelaId: string | null;
  rubroId: string;
  jornales: number;
}

export interface CostoDePlanillaNuevo extends ImportesDePlanilla {
  empresaId: string;
  localidadId: string;
  /** Los dos nulos: trabajo común del campo. */
  cicloId: string | null;
  laborId: string | null;
  laborDelDiaId: string;
  planillaId: string;
  tipo: 'cargo' | 'reversa';
  fechaDelHecho: string;
  fecha: string;
}

export interface CostoDePlanillaGuardado extends CostoDePlanillaNuevo {
  id: string;
}

/** `cultivos.costos_de_planilla`: solo se agrega. */
export interface CostosDePlanilla {
  laboresDe(laborDelDiaIds: string[]): Promise<LaborConCosto[]>;
  /** La labor aunque ya esté anulada: la reversa va al rubro y la parcela de su cargo. */
  labor(laborId: string): Promise<Pick<LaborConCosto, 'rubroId' | 'parcelaId'>>;
  /** Devuelve el `id` de la fila: es el origen de su costo en el auxiliar. */
  agregar(costo: CostoDePlanillaNuevo): Promise<string>;
  /** Los cargos de la planilla que no tienen reversa. */
  cargosVigentes(planillaId: string): Promise<CostoDePlanillaGuardado[]>;
  /** Cuántos cargos sin reversa hay, también los de las fincas que el usuario no ve. */
  contarCargosVigentes(planillaId: string): Promise<number>;
}
