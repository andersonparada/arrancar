import type { CausaDeRevision } from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';

/** Un precio que falta: lo que la oficina pone en «Precios pendientes». Sin precios ni importes. */
export interface PrecioPendienteDto {
  formaDeLaborId: string;
  labor: string;
  forma: 'dia' | 'hora' | 'destajo';
  unidad: string | null;
  localidadId: string;
  personas: number;
  /** Las unidades anotadas, o las horas; nula si no se escribieron. */
  cantidad: string | null;
  desde: string;
}

/** Algo de una persona en un día que alguien tiene que completar o atender. */
export interface PorAtenderDto {
  tipo: 'sin_cantidad' | 'sin_jornal' | 'sin_labor' | 'por_revisar';
  diaId: string;
  cuadrilla: string;
  fecha: string;
  asistenciaId: string;
  trabajadorId: string;
  nombre: string;
  /** Solo en `por_revisar`. */
  revisionId: string | null;
  causa: CausaDeRevision | null;
  /** En descanso o asueto, las que se pagarán si se atiende con recargo. */
  horas: string | null;
  /** Ese día fue además su descanso o asueto. */
  enDescanso: boolean;
  /** Solo en `horas_antes_del_limite`: horas ordinarias que lleva esa semana, con ese día, y el límite. */
  semana?: { lleva: string; limite: string };
}

export interface PendientesDeDiasDto {
  precios: PrecioPendienteDto[];
  porAtender: PorAtenderDto[];
  /** Quien atiende interviene en la planilla: otra persona tendrá que aprobarla (salvo que la empresa permita la misma). */
  quienAtiendeNoAprueba: boolean;
}
