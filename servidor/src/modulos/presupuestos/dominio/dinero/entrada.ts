import type { AporteDeDinero, PagoPendiente } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { Regimen, Tasas } from './impuestos.js';
import type { HechoQueConsume, RenglonPrevisto, RubroDelDinero } from './previsto.js';
import type { Seguimiento } from './seguimiento.js';

export interface AjusteDeImpuesto {
  mes: string;
  clase: 'iva' | 'isr' | 'ict';
  centavos: number;
  motivo: string | null;
}

export interface SeguimientoGuardado extends Seguimiento {
  id: string;
}

export interface Parametros {
  restoQueSeIgnora: number;
  calcularImpuestos: boolean;
}

export interface ImpuestosDeLaEmpresa {
  regimen: Regimen | null;
  tasas: Tasas;
  /** Sobrante de los meses ya declarados, y el primer mes que falta por declarar. */
  remanenteCentavos: number;
  primerMesSinDeclarar: string | null;
}

/** Todo lo que «Dinero por mes» necesita, ya leído. */
export interface DatosDelDinero {
  hoy: string;
  /** Cuántos meses se muestran, contando el actual. */
  meses: number;
  rubros: readonly RubroDelDinero[];
  renglones: readonly RenglonPrevisto[];
  seguimientos: readonly SeguimientoGuardado[];
  compras: readonly HechoQueConsume[];
  /** El IVA que da crédito, por mes de la factura. */
  creditoPorMes: ReadonlyMap<string, number>;
  /** Lo propio de las compras: las retenciones que la empresa practicó y falta enterar. */
  retencionesPorEnterar: readonly PagoPendiente[];
  aportes: readonly AporteDeDinero[];
  /** Nulo cuando no hay de dónde saber el régimen. */
  impuestos: ImpuestosDeLaEmpresa | null;
  ajustes: readonly AjusteDeImpuesto[];
  parametros: Parametros;
  permisos: ReadonlySet<string>;
}
