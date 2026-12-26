import type { RenglonPorPartir } from '../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import type { PorAtenderDto, PrecioPendienteDto } from '../dto/pendientes-de-dias.dto.js';
import type * as dia from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { UnidadDelSalario } from '../../dominio/datos-de-puesto.js';
import type { RenglonGuardado } from '../../dominio/dias-de-cuadrilla/completar-pendientes.js';
import type { RevisionPagada } from '../../dominio/dias-de-cuadrilla/plan-guardado.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';

/** Lo que la oficina cambia de un día ya guardado al atenderlo (PL-DIA-6b). */
export interface AtencionDeDias {
  /** El día de la revisión o de la asistencia; nulo si no existe o el usuario no lo ve. */
  diaDeLaRevision(revisionId: string): Promise<string | null>;
  diaDeLaAsistencia(asistenciaId: string): Promise<string | null>;
  atender(revisionId: string, atencion: AtencionGuardada): Promise<void>;
  marcarSinTrabajo(asistenciaId: string): Promise<void>;
  /** Lo vigente de una persona en un día, con lo que su forma de pago dice de cada labor. */
  asistencia(asistenciaId: string): Promise<AsistenciaPorCompletar>;
  novedadYaUsada(novedadId: string): Promise<boolean>;
  /** Con qué salario mínimo se mide a la persona: la actividad y el departamento de su condición ese día. */
  lugarDelMinimo(trabajadorId: string, fecha: string): Promise<LugarDelMinimo | null>;
}

export interface AtencionGuardada {
  atencion: dia.AtencionDeRevision;
  motivo: string;
  usuarioId: string;
  novedadId: string;
  /** El pago quedó por debajo de lo que manda la ley: la contingencia lo sigue mostrando. */
  bajoLoDeLey: boolean;
}

export interface LugarDelMinimo {
  actividad: ActividadDeSalarioMinimo;
  departamento: string | null;
  /** El jornal o sueldo pactado; nulos en quien va por destajo. */
  salarioBase: string | null;
  unidadDelSalario: UnidadDelSalario | null;
}

/** Un renglón que espera su precio, de un día vigente. */
export interface PendienteDePrecio {
  diaId: string;
  asistenciaId: string;
  trabajadorId: string;
  localidadId: string;
  fecha: string;
}

export interface RenglonDeAsistencia extends Omit<RenglonGuardado, 'precio'> {
  id: string;
  formaDeLaborId: string;
  precio: string | null;
  precioDeLaborId: string | null;
  precioPendiente: boolean;
  actividad: ActividadDeSalarioMinimo | null;
}

/** Lo vigente de una persona en un día, con sus labores en el orden de las tarjetas. */
export interface AsistenciaPorCompletar {
  id: string;
  diaId: string;
  trabajadorId: string;
  fecha: string;
  /** La del día: con ella rige el precio. */
  localidadId: string;
  conSueldo: boolean;
  /** Las horas del día corto que se le aplicaron, en centésimas. */
  horasCortas?: number | null;
  porHoraSoloMinimo?: boolean;
  causa: dia.CausaDelDiaIncompleto | null;
  /** Diezmilésimas de día. */
  trabajada: number;
  enDescanso: boolean;
  /** Centésimas de las horas extra que están o estuvieron por revisar. */
  horasQueEsperan: number;
  /** Las horas extra escritas aparte, en centésimas. */
  horasExtra: number | null;
  revisiones: RevisionPagada[];
  renglones: RenglonDeAsistencia[];
}

export interface RenglonResuelto {
  id: string;
  precio: string;
  precioDeLaborId: string;
  novedadId: string | null;
}

export interface PendientesDePrecio {
  /** Los que el usuario ve, desde esa fecha. */
  visibles(formaDeLaborId: string, desde: string): Promise<PendienteDePrecio[]>;
  /** Cuántos hay en toda la empresa, se vean o no. */
  contar(formaDeLaborId: string, desde: string): Promise<number>;
  /** Toma los días hasta terminar la transacción, en orden. */
  tomarDias(diaIds: string[]): Promise<void>;
  asistencias(asistenciaIds: string[]): Promise<AsistenciaPorCompletar[]>;
  completar(renglones: RenglonResuelto[]): Promise<void>;
}

export interface ConsultasDePendientes {
  precios(): Promise<PrecioPendienteDto[]>;
  porAtender(): Promise<PorAtenderDto[]>;
  /** Lo que hace falta para saber cuántas horas se pagarán en cada revisión de descanso o asueto. */
  anotadoEnDescanso(asistenciaIds: string[]): Promise<AnotadoEnDescanso[]>;
}

export interface AnotadoEnDescanso {
  asistenciaId: string;
  /** La parte del día que vino, como texto decimal. */
  parte: string;
  horasExtra: string | null;
  renglones: { forma: RenglonPorPartir['forma']; horas: string | null }[];
  /** Las horas que ya esperan en sus otras revisiones. */
  enOtrasRevisiones: string[];
}
