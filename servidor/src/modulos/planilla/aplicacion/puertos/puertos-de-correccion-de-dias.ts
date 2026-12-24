import type * as dia from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { PlanillaQueLaTomo } from '../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type * as filas from './puertos-de-dias.js';

export interface DiaGuardado extends filas.FilaDeDia {
  cuadrilla: string;
  version: number;
  estado: dia.EstadoDeDia;
  creadoPor: string | null;
  motivoDeAnulacion: string | null;
}

export type RevisionGuardada = filas.FilaDeRevision & {
  estado: dia.EstadoDeRevision;
  atencion: dia.AtencionDeRevision | null;
};
export type AsistenciaGuardada = filas.FilaDeAsistencia & { sinTrabajoAsignado: boolean };

/** Lo vigente de un día. */
export interface DetalleDelDia {
  asistencias: AsistenciaGuardada[];
  tarjetas: filas.FilaDeTarjeta[];
  renglones: filas.FilaDeRenglon[];
  revisiones: RevisionGuardada[];
}

/** Una novedad que paga o sostiene a alguien del día, la vea o no quien pregunta. */
export interface PagoDelDia {
  asistenciaId: string;
  novedadId: string;
  /** Nació del día: se anula con él. La que ya existía y atendió una revisión, no. */
  delDia: boolean;
  /** La planilla que la tomó, si alguna. */
  planilla: PlanillaQueLaTomo | null;
}

export interface CorreccionDeDias {
  /** Nulo si no existe o el usuario no lo ve. Con `paraCambiar`, lo toma hasta terminar la transacción. */
  buscar(diaId: string, opciones?: { paraCambiar: boolean }): Promise<DiaGuardado | null>;
  detalle(diaId: string): Promise<DetalleDelDia>;
  /** Cuántas personas vigentes tiene, se vean o no. */
  personasDelDia(diaId: string): Promise<number>;
  pagos(diaId: string): Promise<PagoDelDia[]>;
  /** Dejan de valer las asistencias (con sus renglones y revisiones) y las tarjetas: nada se borra. */
  retirar(ids: { asistencias: string[]; tarjetas: string[] }): Promise<void>;
  /** Cuántas se anularon: solo las que el usuario ve y ninguna planilla tomó. */
  anularNovedades(ids: string[]): Promise<number>;
  cambiarTarjeta(tarjeta: filas.FilaDeTarjeta): Promise<void>;
  /** Sube la versión del día. */
  avanzar(dia: DiaGuardado): Promise<void>;
  anular(dia: DiaGuardado, datos: { usuarioId: string; motivo: string }): Promise<void>;
}
