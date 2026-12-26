import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import type { PersonaEnEdicion } from '../trabajadores/edicion-de-alta-rapida';

/** El día mientras se anota. */
export interface PersonaDelDiaEnEdicion {
  /** Su ficha, o `nueva-N` si todavía no la tiene. */
  ref: string;
  trabajadorId: string | null;
  nombre: string;
  codigo: string;
  /** Nula: un prestado que todavía no se marcó; no viaja. */
  situacion: api.SituacionDelDia | null;
  medioDia: boolean;
  /** «Vino unas horas»: nulo si no se eligió; vacío mientras no se escriben. */
  unasHoras: string | null;
  /** La suya; nula usa la que se respondió para todos. */
  causa: api.CausaDelDiaIncompleto | null;
  horasExtra: string;
  /** Las horas de más que se escribieron y sobre qué jornada, si el horario las ha cambiado desde entonces; no viaja. */
  extraEscrita?: { horas: string; jornada: number };
  conSueldo: boolean;
  /** Contratado después del último día de la cuadrilla. */
  esNuevoEnLaFinca?: true;
  conAusencia: boolean;
  /** La fecha es su descanso o asueto (lo dice el servidor; nunca se deduce aquí). */
  descanso?: api.PersonaDeLaPantalla['descanso'];
  asueto?: string;
  /** De otra cuadrilla: «Marcar a todos» de un día de descanso no la incluye. */
  prestado?: true;
  yaAnotado: number;
  horasDeJornada: number;
  /** La suya de siempre, cuando en un día corto `horasDeJornada` son las de ese día. */
  jornadaPropia?: number;
  nueva: PersonaEnEdicion | null;
  primerDia: string;
  motivoDelPrimerDia: string;
  /** Ya está en una planilla: se ve, pero no se cambia. Dice en cuál. */
  candado: string | null;
}

export interface RenglonEnEdicion {
  ref: string;
  /** La parte del día que se eligió a mano (1, 0.5 o 0.25); nula: la reparte el servidor. */
  parte: number | null;
  cantidad: string;
  horas: string;
}

export interface TarjetaEnEdicion {
  clave: number;
  formaDeLaborId: string;
  dondeTexto: string;
  /** La siembra donde se hizo; sin ella, es trabajo general. */
  lugar?: api.LugarDeTarjeta;
  /** Hay varias siembras y todavía no se ha dicho cuál (o que fue trabajo general). */
  faltaElLugar?: boolean;
  /** Se escogió «Trabajo general» habiendo siembras: solo así se propone otro día sin preguntar. */
  general?: true;
  modo: api.ModoDeCantidad;
  total: string;
  renglones: RenglonEnEdicion[];
}

export interface DiaEnEdicion {
  nadieTrabajo: boolean;
  /** El horario corto con que se anota; sin él, día corriente. */
  horasCortas?: string;
  /** Qué horas escritas revisar tras cambiar cuántas es el día; no viaja. */
  avisoDeHoras?: string;
  causaComun: api.CausaDelDiaIncompleto | null;
  personas: PersonaDelDiaEnEdicion[];
  tarjetas: TarjetaEnEdicion[];
}
