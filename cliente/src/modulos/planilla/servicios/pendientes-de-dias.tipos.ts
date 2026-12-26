import type { CausaDeRevision, PrecioPendiente } from './dias-de-cuadrilla.tipos';

export interface PorAtender {
  tipo: 'sin_cantidad' | 'sin_jornal' | 'sin_labor' | 'por_revisar';
  diaId: string;
  cuadrilla: string;
  fecha: string;
  asistenciaId: string;
  trabajadorId: string;
  nombre: string;
  revisionId: string | null;
  causa: CausaDeRevision | null;
  horas: string | null;
  /** Ese día fue además su descanso o asueto. */
  enDescanso?: boolean;
  /** Solo en `horas_antes_del_limite`: horas ordinarias de la semana, con ese día, y el límite. */
  semana?: { lleva: string; limite: string };
}

export interface PendientesDeDias {
  precios: PrecioPendiente[];
  porAtender: PorAtender[];
  quienAtiendeNoAprueba?: boolean;
}

/** «Se pagó aparte» señala el monto que ya existe o escribe el concepto y el monto. */
export type AtencionPorGuardar =
  | { atencion: 'pagada_como_extra'; motivo: string }
  /** Sin `horas`, el servidor paga las anotadas de su jornada. */
  | { atencion: 'pagada_con_recargo'; motivo: string; horas?: string }
  | { atencion: 'pagada_aparte'; motivo: string; novedadId: string }
  | { atencion: 'pagada_aparte'; motivo: string; conceptoId: string; monto: string };
