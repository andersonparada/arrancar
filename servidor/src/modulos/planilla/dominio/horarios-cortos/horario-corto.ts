import { diaDeLaSemana } from '../../../core/calendario/dominio/fecha-iso.js';
import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';

/** El horario corto de un día de la semana (`diseno-dia-de-la-cuadrilla.md` §6.4, paso 2). */
export const MODOS_DE_HORARIO = ['corto', 'todo_el_dia', 'se_pregunta', 'como_la_empresa'] as const;
export const ESTADOS_DE_HORARIO = ['vigente', 'anulado'] as const;

export type ModoDeHorario = (typeof MODOS_DE_HORARIO)[number];
export type EstadoDeHorario = (typeof ESTADOS_DE_HORARIO)[number];

export interface HorarioCorto {
  id: string;
  /** Nula: el de la empresa. */
  cuadrillaId: string | null;
  /** 1 (lunes) a 7 (domingo), como `isodow`. */
  diaDeLaSemana: number;
  modo: ModoDeHorario;
  /** Solo con `corto`. */
  horas: string | null;
  vigenteDesde: string;
  estado: EstadoDeHorario;
}

export interface HorarioQueRige {
  modo: Exclude<ModoDeHorario, 'como_la_empresa'>;
  horas: string | null;
  /** Nula si nadie lo ha fijado: se pregunta. */
  vigenteDesde: string | null;
  deLaCuadrilla: boolean;
}

export class HorarioCortoInvalido extends DatoInvalido {
  readonly codigo = 'horario_invalido';
}

const SIN_DEFINIR: HorarioQueRige = { modo: 'se_pregunta', horas: null, vigenteDesde: null, deLaCuadrilla: false };

/** El día de la semana de una fecha, de 1 (lunes) a 7. */
export const diaIso = (fecha: string): number => diaDeLaSemana(fecha) || 7;

function ultimo(filas: readonly HorarioCorto[], fecha: string): HorarioCorto | undefined {
  const hasta = filas.filter((f) => f.estado === 'vigente' && f.vigenteDesde <= fecha);
  return hasta.sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde))[0];
}

/**
 * El horario que rige un día para una cuadrilla (§2.1): su fila vigente más reciente; si no hay o dice «como la empresa»,
 * la de la empresa; y sin ninguna, se pregunta.
 */
export function horarioQueRige(
  filas: readonly HorarioCorto[],
  { cuadrillaId, diaDeLaSemana: dia, fecha }: { cuadrillaId: string | null; diaDeLaSemana: number; fecha: string },
): HorarioQueRige {
  const delDia = filas.filter((f) => f.diaDeLaSemana === dia);
  const suya = cuadrillaId
    ? ultimo(
        delDia.filter((f) => f.cuadrillaId === cuadrillaId),
        fecha,
      )
    : undefined;
  const conSuyo = suya !== undefined && suya.modo !== 'como_la_empresa';
  const fila = conSuyo
    ? suya
    : ultimo(
        delDia.filter((f) => f.cuadrillaId === null),
        fecha,
      );
  if (!fila || fila.modo === 'como_la_empresa') return SIN_DEFINIR;
  return { modo: fila.modo, horas: fila.horas, vigenteDesde: fila.vigenteDesde, deLaCuadrilla: conSuyo };
}

/** @throws HorarioCortoInvalido */
export function exigirHorarioBienEscrito({
  cuadrillaId,
  modo,
  horas,
}: Pick<HorarioCorto, 'cuadrillaId' | 'modo' | 'horas'>): void {
  if ((modo === 'corto') !== (horas !== null)) {
    throw new HorarioCortoInvalido('Las horas se escriben solo cuando ese día se termina antes.');
  }
  if (horas !== null && !(Number(horas) > 0 && Number(horas) < 8)) {
    throw new HorarioCortoInvalido('Las horas del día corto van de más de 0 a menos de 8.');
  }
  if (modo === 'como_la_empresa' && cuadrillaId === null) {
    throw new HorarioCortoInvalido('«Igual que la empresa» es solo para una cuadrilla.');
  }
}
