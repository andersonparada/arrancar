import type { LugarDelEnvio, LugarDeTarjeta, SiembraParaLabores } from './dias-de-cuadrilla-lugares.tipos';
import type { PersonaDeAltaRapida } from './trabajadores.api';

export type * from './dias-de-cuadrilla-lugares.tipos';

/** `no_le_tocaba` es «Hoy no le tocaba»: sale del día sin falta. */
export type SituacionDelDia = 'presente' | 'falto' | 'permiso' | 'no_le_tocaba';
export type CausaDelDiaIncompleto = 'acordado' | 'lluvia' | 'empresa' | 'horario_normal';
export type ModoDeCantidad = 'por_persona' | 'total_del_grupo';
export type FormaDePago = 'dia' | 'hora' | 'destajo';

export interface CuadrillaParaElDia {
  id: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
}

export interface AsuetoDeLaSemana {
  fecha: string;
  nombre: string;
  medioDia: boolean;
}

/** De qué cuadrilla, finca y fecha se habla. */
export interface ConsultaDelDia {
  cuadrillaId: string;
  localidadId: string;
  fecha: string;
}

export interface PersonaDeLaPantalla {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  presente: boolean;
  descanso?: 'si' | 'mas_de_medio_dia';
  asueto?: string;
  prestado: boolean;
  /** Se contrató después del último día de la cuadrilla: no viene marcado. */
  nuevo?: true;
  conSueldo: boolean;
  conAusencia: boolean;
  /** Parte del día (0 a 1) que ya tiene anotada en otro lado. */
  yaAnotado: number;
  horasDeJornada: number;
}

export interface TarjetaDeLaPantalla {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  lugar?: LugarDeTarjeta;
  /** Aquel día, pudiendo elegir siembra, se escogió «Trabajo general». */
  general?: true;
  modoDeCantidad: ModoDeCantidad | null;
  cadaUnoEnLoSuyo: boolean;
  personas: string[];
}

export interface FormaDeLaPantalla {
  formaDeLaborId: string;
  labor: string;
  variante: string | null;
  forma: FormaDePago;
  unidad: string | null;
  seSumaAlDia: boolean;
  cantidadPropuesta: ModoDeCantidad;
  tienePrecio: boolean;
  /** Se puede anotar en una siembra. */
  enSiembra?: true;
  /** A destajo: lo mayor anotado por la cuadrilla en los últimos días, por persona y del grupo. */
  antes?: { porPersona: number; total: number; fecha: string };
}

export interface BorradorDelDia {
  contenido: unknown;
  versionBase: number | null;
  guardadoEn: string;
}

export interface PantallaDelDia {
  cuadrilla: { id: string; nombre: string };
  localidadId: string;
  fecha: string;
  diaId: string | null;
  hayJornada: boolean;
  personas: PersonaDeLaPantalla[];
  /** El último día en que alguien vino; nulo en el primer día de la cuadrilla. */
  ultimoConGente?: { fecha: string; personas: string[] } | null;
  /** Sin días anteriores, desde qué día posterior se tomó la gente. */
  gentePosteriorDesde?: string | null;
  omitidas: string[];
  tarjetas: TarjetaDeLaPantalla[];
  formas: FormaDeLaPantalla[];
  /** Las siembras abiertas de la finca; no viene si no hay ninguna donde anotar. */
  siembras?: SiembraParaLabores[];
  borrador: BorradorDelDia | null;
  semana: { fecha: string; diaId: string | null }[];
  /** El horario corto que rige esa fecha, y si quien anota puede decirlo cuando nadie lo ha fijado. */
  horario?: HorarioDeLaPantalla;
}

export interface HorarioDeLaPantalla {
  modo: 'corto' | 'todo_el_dia' | 'se_pregunta';
  horas: string | null;
  puedeResponder: boolean;
}

export interface PersonaDelEnvio {
  ref: string;
  trabajadorId?: string;
  personaNueva?: PersonaDeAltaRapida | { nombres: string; apellidos: string };
  primerDia?: string;
  motivoDelPrimerDia?: string | null;
  situacion: SituacionDelDia;
  medioDia: boolean;
  causaDelDiaIncompleto: CausaDelDiaIncompleto | null;
  /** «Vino unas horas»; con ellas `medioDia` es falso. */
  horas: string | null;
  horasExtra: string | null;
}

export interface TarjetaDelEnvio {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  lugar?: LugarDelEnvio;
  /** Se escogió «Trabajo general» habiendo siembras. */
  general?: true;
  modoDeCantidad: ModoDeCantidad | null;
  totalDelGrupo: string | null;
  cadaUnoEnLoSuyo: boolean;
  renglones: { persona: string; parte: string | null; horas: string | null; cantidad: string | null }[];
}

export interface ContenidoDelDia {
  /** El horario corto con que se anota el día; sin él, día corriente. */
  horasDelDiaCorto?: string | null;
  nadieTrabajo: boolean;
  personas: PersonaDelEnvio[];
  tarjetas: TarjetaDelEnvio[];
}

export interface DiaPorGuardar extends ContenidoDelDia, ConsultaDelDia {
  claveDeIdempotencia: string;
}

export interface RespuestaDelDia {
  diaId: string;
  version: number;
  avisos: { codigo: string; mensaje: string }[];
}

export interface DatosParaAltasDelDia {
  vigenteDesde: string;
  faltaParaElPlazo: ('vigenteHasta' | 'descripcionDelHecho')[];
  tipoDePago: 'sueldo' | 'jornal' | 'destajo' | 'mixto';
  jornadasAnteriores: { jornadaId: string; fecha: string; personas: number }[];
  jornadasAnterioresFueraDeAlcance: number;
  altasConJornadasAnteriores: 'avisar' | 'bloquear';
  diaAtrasado: boolean;
}

/** Una corrección: el día completo (la cuadrilla, la finca y la fecha no cambian), con la versión que se abrió. */
export interface CorreccionPorGuardar extends ContenidoDelDia {
  claveDeIdempotencia: string;
  version: number;
  motivo: string | null;
}

export interface PlanillaQueLaTomo {
  desde: string;
  hasta: string;
  estado: string;
}

export interface PersonaGuardada {
  asistenciaId: string;
  trabajadorId: string;
  nombre: string;
  codigo: string;
  situacion: SituacionDelDia;
  parte: string;
  medioDia: boolean;
  causaDelDiaIncompleto: CausaDelDiaIncompleto | null;
  horas: string | null;
  horasExtra: string | null;
  conSueldo: boolean;
  /** Con valor, no se puede cambiar desde el día. */
  enPlanilla: PlanillaQueLaTomo | null;
}

export interface TarjetaGuardada {
  formaDeLaborId: string;
  orden: number;
  descripcion: string;
  dondeTexto: string | null;
  lugar?: LugarDeTarjeta;
  /** Se escogió «Trabajo general» habiendo siembras. */
  general?: true;
  modoDeCantidad: ModoDeCantidad | null;
  totalDelGrupo: string | null;
  renglones: { persona: string; parte: string; horas: string | null; cantidad: string | null; pendiente: boolean }[];
}

/** Un día ya guardado: nunca precios ni importes. */
export interface DiaGuardado {
  id: string;
  cuadrillaId: string;
  cuadrilla: string;
  localidadId: string;
  fecha: string;
  version: number;
  nadieTrabajo: boolean;
  personasQueNoVe: number;
  /** El horario corto con que se anotó; nulo, día corriente. */
  horasDelDiaCorto?: string | null;
  personas: PersonaGuardada[];
  tarjetas: TarjetaGuardada[];
}

export type CausaDeRevision =
  | 'descanso_o_asueto'
  | 'horas_sobre_el_maximo'
  | 'horas_en_labor_peligrosa'
  | 'horas_extra_con_tareas'
  | 'horas_antes_del_limite';

export interface PrecioPendiente {
  formaDeLaborId: string;
  labor: string;
  forma: FormaDePago;
  unidad: string | null;
  localidadId: string;
  personas: number;
  cantidad: string | null;
  desde: string;
}

export type * from './pendientes-de-dias.tipos';
export type * from './faltas-por-clasificar.tipos';
