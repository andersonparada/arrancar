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
  /** `a_variacion`: no entra al auxiliar de la siembra, que ya estaba cerrada. */
  tratamiento: 'al_ciclo' | 'a_variacion';
  fechaDelHecho: string;
  fecha: string;
}

export interface CostoDePlanillaGuardado extends CostoDePlanillaNuevo {
  id: string;
}

/** Un costo que está en variación y que la reapertura de su siembra mete a su auxiliar. */
export interface CostoEnVariacion {
  /** El cargo: es el origen del costo en el auxiliar, también para su reversa. */
  cargoId: string;
  planillaId: string;
  laborId: string;
  fecha: string;
  fechaDelHecho: string;
  localidadId: string;
  esReversa: boolean;
  /** Positivo en un cargo; negativo en una reversa. */
  montoCentavos: number;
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
  /** Si ese cargo está en el auxiliar de su siembra (entró al aprobar o al reabrirla). */
  estaEnElAuxiliar(cargoId: string): Promise<boolean>;
  /** Lo de la siembra que sigue en variación; un cargo y su reversa que están los dos fuera se anulan entre sí. */
  enVariacion(cicloId: string): Promise<CostoEnVariacion[]>;
}
