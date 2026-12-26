import type { HorarioCorto } from '../../dominio/horarios-cortos/horario-corto.js';

export interface HorarioCortoGuardado extends HorarioCorto {
  motivo: string;
  motivoDeAnulacion: string | null;
}

export type HorarioCortoNuevo = Omit<HorarioCortoGuardado, 'estado' | 'motivoDeAnulacion'> & { empresaId: string };

export interface RepositorioDeHorariosCortos {
  /** Los de la empresa y, si se pide, los de esa cuadrilla, anulados incluidos, del más reciente al más viejo. */
  listar(cuadrillaId: string | null): Promise<HorarioCortoGuardado[]>;
  buscar(id: string): Promise<HorarioCortoGuardado | null>;
  agregar(horario: HorarioCortoNuevo): Promise<void>;
  anular(id: string, datos: { usuarioId: string; motivo: string }): Promise<void>;
  /** Días vigentes ya anotados en ese día de la semana desde la fecha, de esa cuadrilla o de cualquiera. */
  diasAnotados(consulta: { cuadrillaId: string | null; diaDeLaSemana: number; desde: string }): Promise<number>;
}
