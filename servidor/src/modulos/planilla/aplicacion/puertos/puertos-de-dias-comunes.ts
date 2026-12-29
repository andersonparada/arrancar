import type { ClaseDeNovedad, OrigenDeNovedad } from '../../dominio/datos-de-novedad.js';
import type { Jornada } from '../../dominio/datos-de-puesto.js';
import type { DescansoDelDia } from '../../dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';

/** La planilla cuyos días comunes se buscan. */
export interface PlanillaConDias {
  id: string;
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  /** Aprobada: solo lo que ella pagó. Sin aprobar, además lo que todavía no tomó ninguna. */
  aprobada: boolean;
  /** De lo que no tiene planilla, solo lo de quienes liquida (con recibo en ella). */
  finiquito: boolean;
}

/** Un día o unas unidades vigentes, con lo que la planilla pagó por ellos. */
export interface DiaAnotado {
  /** La unidad del concepto, en lo anotado por unidades. */
  unidad?: string | null;
  novedadId: string;
  trabajadorId: string;
  nombre: string;
  fecha: string;
  clase: ClaseDeNovedad;
  cantidad: string | null;
  parteDelDia: string | null;
  origen: OrigenDeNovedad;
  conceptoId: string;
  descansoMovidoA: string | null;
  /** La suma de sus líneas en los recibos de la planilla; '0' si no tiene. */
  pagado: string;
  /** El precio copiado al anotarlo. */
  precio?: string | null;
  /** En las horas con recargo de un destajo, lo producido. */
  producido?: string | null;
  unidadProducida?: string | null;
  observaciones?: string | null;
  /** En un monto, si el concepto es de salario extraordinario. */
  extraordinario?: boolean;
  /** En un monto, lo que vale y lo que se respondió sobre si es el recargo de la tarde. */
  monto?: string | null;
  esRecargoDeLaTarde?: boolean | null;
}

/** Lo que guardó un recargo de lo que reemplazó; `comunesAnuladas` nulo: se anotó antes de guardarlo. */
export interface ReemplazoDelRecargo {
  comunesAnuladas: string[] | null;
  mananaAgregadaId: string | null;
}

/** El día común que se anuló para anotar el recargo que hoy sobra. */
export interface DiaComunAnulado {
  clase: ClaseDeNovedad;
  conceptoId: string;
  cantidad: string;
  observaciones: string | null;
}

export interface ConsultasDeDiasComunes {
  anotados(planilla: PlanillaConDias): Promise<DiaAnotado[]>;
  /** Las horas con recargo vigentes de la planilla y las que ella pagaría. */
  recargos(planilla: PlanillaConDias): Promise<DiaAnotado[]>;
  /** Los montos de salario extraordinario de la planilla: en un medio asueto a destajo son el recargo de la tarde. */
  recargosComoMonto(planilla: PlanillaConDias): Promise<DiaAnotado[]>;
  reemplazos(recargoIds: string[]): Promise<ReemplazoDelRecargo[]>;
  /** Lo anulado, como estaba, para volver a anotarlo. */
  anulados(novedadIds: string[]): Promise<DiaComunAnulado[]>;
  /** De qué salario mínimo se trata para la persona ese día: su actividad, departamento y jornada. */
  referenciaDelMinimo(trabajadorId: string, fecha: string): Promise<ReferenciaDelMinimo | null>;
  /** El concepto de sistema «Jornal». */
  conceptoDeJornal(): Promise<string>;
  /** ¿La persona tiene algo trabajado anotado ese día (novedades, El día o una jornada de cuadrilla)? */
  trabajoEn(trabajadorId: string, fecha: string): Promise<boolean>;
  /** El concepto de sistema «Trabajo en descanso o asueto». */
  conceptoDeDescanso(): Promise<string>;
}

export interface ReferenciaDelMinimo {
  actividad: ActividadDeSalarioMinimo;
  departamento: string | null;
  jornada: Jornada;
}

export interface DetalleDelDescanso {
  descanso: DescansoDelDia;
  esAsueto: boolean;
  /** Centésimas de las horas de su jornada. */
  jornada: number;
  fechaAncla: string;
  /** Ese día cobra a destajo. */
  aDestajo: boolean;
  /** Cobra sueldo: la mañana de un medio asueto va dentro de él y no se puede anotar. */
  conSueldo: boolean;
}

export interface DescansosDeLasPersonas {
  delDia(trabajadorIds: string[], fecha: string): Promise<Map<string, DetalleDelDescanso>>;
}
