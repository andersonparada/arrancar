import type { LugarEscrito } from './lugar-de-la-tarjeta.js';

/** Lo que se guarda de El día de la cuadrilla (`docs/modulos/diseno-dia-de-la-cuadrilla.md` §7). */
export const ESTADOS_DE_DIA = ['vigente', 'anulado'] as const;
/** `no_le_tocaba` es «Hoy no le tocaba»: sale del día sin falta. */
export const SITUACIONES_DEL_DIA = ['presente', 'falto', 'permiso', 'no_le_tocaba'] as const;
/**
 * Por qué a un presente le faltó parte del día (§6.4). Sin causa escrita es `empresa`. `horario_normal` es el sábado que
 * termina a mediodía por costumbre o acuerdo: cuenta el día completo.
 */
export const CAUSAS_DEL_DIA_INCOMPLETO = ['acordado', 'lluvia', 'empresa', 'horario_normal'] as const;
export const MODOS_DE_CANTIDAD = ['por_persona', 'total_del_grupo'] as const;
export const CAUSAS_DE_REVISION = [
  'descanso_o_asueto',
  'horas_sobre_el_maximo',
  'horas_en_labor_peligrosa',
  'horas_extra_con_tareas',
  'horas_antes_del_limite',
] as const;
export const ESTADOS_DE_REVISION = ['pendiente', 'atendida'] as const;
export const ATENCIONES_DE_REVISION = ['pagada_como_extra', 'pagada_aparte', 'pagada_con_recargo'] as const;

export type EstadoDeDia = (typeof ESTADOS_DE_DIA)[number];
export type SituacionDelDia = (typeof SITUACIONES_DEL_DIA)[number];
export type CausaDelDiaIncompleto = (typeof CAUSAS_DEL_DIA_INCOMPLETO)[number];
export type ModoDeCantidad = (typeof MODOS_DE_CANTIDAD)[number];
export type CausaDeRevision = (typeof CAUSAS_DE_REVISION)[number];
export type EstadoDeRevision = (typeof ESTADOS_DE_REVISION)[number];
export type AtencionDeRevision = (typeof ATENCIONES_DE_REVISION)[number];

/** Lo que se escribe de una persona. `ref` solo sirve para señalarla desde las tarjetas del mismo envío. */
export interface PersonaEscrita {
  ref: string;
  trabajadorId: string;
  situacion: SituacionDelDia;
  medioDia: boolean;
  causaDelDiaIncompleto: CausaDelDiaIncompleto | null;
  /** «Vino unas horas»: las que vino, menos que su jornada; nulo si no se escribieron. */
  horas: string | null;
  horasExtra: string | null;
}

export interface RenglonEscrito {
  /** La `ref` de la persona. */
  persona: string;
  /** Nula: la calcula el servidor. */
  parte: string | null;
  /** El total de horas en una labor por hora. */
  horas: string | null;
  cantidad: string | null;
}

export interface TarjetaEscrita {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  /** Con `cicloId`, la labor se anota además en Cultivos; sin él, es trabajo general. */
  lugar?: LugarEscrito | null;
  /** Se escogió «Trabajo general» habiendo siembras donde anotar la labor. */
  general?: boolean | undefined;
  modoDeCantidad: ModoDeCantidad | null;
  totalDelGrupo: string | null;
  cadaUnoEnLoSuyo: boolean;
  renglones: RenglonEscrito[];
}

export interface DiaEscrito {
  cuadrillaId: string;
  localidadId: string;
  fecha: string;
  nadieTrabajo: boolean;
  /** El horario corto con que se anota el día (p. ej. «4»); nulo, el día corriente. */
  horasDelDiaCorto?: string | null | undefined;
  personas: PersonaEscrita[];
  tarjetas: TarjetaEscrita[];
}

/** Una persona como llega: con su ficha, o nueva y por dar de alta al guardar. */
export interface PersonaPorAnotar extends Omit<PersonaEscrita, 'trabajadorId'> {
  trabajadorId?: string | undefined;
  personaNueva?: unknown;
}

export type DiaPorAnotar = Omit<DiaEscrito, 'personas'> & { personas: PersonaPorAnotar[] };
