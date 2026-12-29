import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  AporteDeDinero,
  ConsultaDeDinero,
  PagoPendiente,
} from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type {
  AjusteDeImpuesto,
  ImpuestosDeLaEmpresa,
  Parametros,
  SeguimientoGuardado,
} from '../../dominio/dinero/entrada.js';
import type { Regimen, Tasas } from '../../dominio/dinero/impuestos.js';
import type { HechoQueConsume, RenglonPrevisto, RubroDelDinero } from '../../dominio/dinero/previsto.js';

/** Lo que Presupuestos tiene guardado y lo que lee del Libro de compras. */
export interface LecturaDelPlanDeDinero {
  rubros(): Promise<RubroDelDinero[]>;
  /** Los de los presupuestos principales, con mes anterior a `antesDe`. */
  renglones(antesDe: string): Promise<RenglonPrevisto[]>;
  seguimientos(): Promise<SeguimientoGuardado[]>;
  ajustes(desdeElMes: string): Promise<AjusteDeImpuesto[]>;
}

export interface ComprasParaDinero {
  /** Las compras desde una fecha; con Contabilidad, con la cuenta que dicen sus enlaces. */
  hechos(desde: string, conContabilidad: boolean): Promise<HechoQueConsume[]>;
  creditoPorMes(desde: string): Promise<Map<string, number>>;
  retencionesPorEnterar(): Promise<PagoPendiente[]>;
  /** Lo que sobró en el último mes declarado y el primero que falta por declarar. */
  declarado(): Promise<Pick<ImpuestosDeLaEmpresa, 'remanenteCentavos' | 'primerMesSinDeclarar'>>;
}

export interface VecinosDelDinero {
  aportes(operador: Operador, consulta: ConsultaDeDinero): Promise<AporteDeDinero[]>;
  regimenEn(operador: Operador, fecha: string): Promise<Regimen | null>;
}

export interface ConfiguracionDelDinero {
  parametros(operador: Operador): Promise<Parametros>;
  tasas(operador: Operador): Promise<Tasas>;
}
