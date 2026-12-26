import type * as dia from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { SiembraParaLabores } from '../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { LugarDeTarjeta } from '../../dominio/dias-de-cuadrilla/lugar-de-la-tarjeta.js';
import type { DatosParaLasAltasDto } from './datos-para-el-reparto.dto.js';
import type { PersonaDeAltaRapida, VistaDelTrabajador } from './trabajador.dto.js';
import type { FormaDePagoDeLabor } from '../../dominio/datos-de-labor.js';

type ModoDeCantidad = dia.ModoDeCantidad;

/** Una persona del envío; la nueva trae los datos del alta rápida y desde cuándo trabaja. */
export interface PersonaSolicitada extends dia.PersonaPorAnotar {
  personaNueva?: PersonaDeAltaRapida | undefined;
  primerDia?: string | undefined;
  motivoDelPrimerDia?: string | null | undefined;
}

export interface SolicitudDeDia extends Omit<dia.DiaEscrito, 'personas'> {
  claveDeIdempotencia: string;
  personas: PersonaSolicitada[];
}

/** Quién puede dar de alta y cómo ve: lo decide el controlador con los permisos de la solicitud. */
export interface PermisosDelDia {
  puedeDarDeAlta: boolean;
  /** Puede fijar horarios cortos: es «la oficina». */
  puedeFijarElHorario: boolean;
  vista: VistaDelTrabajador;
}

/** El borrador del día (§7.6): ids, situaciones, causas, partes y cantidades; de una persona nueva, solo el nombre. */
export interface ContenidoDeBorrador {
  nadieTrabajo: boolean;
  horasDelDiaCorto?: string | null;
  personas: unknown[];
  tarjetas: unknown[];
}

export interface SolicitudDeBorrador extends ConsultaDeLaPantalla {
  contenido: ContenidoDeBorrador;
  /** La versión del día que se está corrigiendo; nula en uno nuevo. */
  versionBase: number | null;
}

export interface BorradorDeLaPantalla {
  contenido: unknown;
  versionBase: number | null;
  guardadoEn: string;
}

export interface AvisoDelDia {
  codigo: string;
  mensaje: string;
}

/** Nunca lleva precios, jornales ni totales de dinero: tampoco el resultado que se guarda con la clave. */
export interface RespuestaDeDia {
  diaId: string;
  version: number;
  avisos: AvisoDelDia[];
  /** Las labores que nacieron en Cultivos (PL-DIA-8a); vacío sin él. */
  labores: { numero: string; lugar: string }[];
}

export interface ConsultaDeLaPantalla {
  cuadrillaId: string;
  localidadId: string;
  fecha: string;
}

export interface PersonaDeLaPantalla {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  /** Viene marcada como presente; no a los prestados ni a quien la fecha le toca descanso o asueto entero. */
  presente: boolean;
  /** La fecha es su descanso o asueto; `mas_de_medio_dia`, el asueto desde el mediodía. Sin él, día corriente. */
  descanso?: 'si' | 'mas_de_medio_dia';
  /** El nombre de su asueto ese día. */
  asueto?: string;
  prestado: boolean;
  /** Se contrató después del último día de la cuadrilla: no se marca solo. */
  nuevo?: true;
  conSueldo: boolean;
  /** Tiene anotada una ausencia que cubre la fecha. */
  conAusencia: boolean;
  /** Parte del día (0 a 1) que ya tiene anotada en otro lado, sin decir dónde. */
  yaAnotado: number;
  /** Horas ordinarias de su jornada ese día: para decir «8 + 2 = 10 horas». */
  horasDeJornada: number;
}

/** Una cuadrilla propia y abierta, con su finca, para elegir de cuál es el día. */
export interface CuadrillaParaElDia {
  id: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  /** La vecindad que se propone a quien se da de alta. */
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
}

export interface TarjetaDeLaPantalla {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  /** La siembra y el lote con que se anotó; solo si la siembra sigue abierta. */
  lugar?: LugarDeTarjeta;
  /** Aquel día, pudiendo elegir siembra, se escogió «Trabajo general». */
  general?: true;
  modoDeCantidad: ModoDeCantidad | null;
  cadaUnoEnLoSuyo: boolean;
  /** Quiénes estaban en ella, sin cantidades ni horas. */
  personas: string[];
}

export interface FormaDeLaPantalla {
  formaDeLaborId: string;
  labor: string;
  variante: string | null;
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  seSumaAlDia: boolean;
  cantidadPropuesta: ModoDeCantidad;
  /** `false`: falta el precio en esta finca; no se dice cuál es. */
  tienePrecio: boolean;
  /** Su labor está enlazada con Cultivos: se puede anotar en una siembra. */
  enSiembra?: true;
  /** A destajo: lo mayor que anotó la cuadrilla en los últimos días (por persona y del grupo). */
  antes?: { porPersona: number; total: number; fecha: string };
}

export interface PantallaDelDiaDto {
  cuadrilla: { id: string; nombre: string };
  localidadId: string;
  fecha: string;
  /** El día que ya existe, si quien pregunta lo ve. */
  diaId: string | null;
  /** La cuadrilla ya tiene ese día una jornada sin nombres: no se puede anotar. */
  hayJornada: boolean;
  personas: PersonaDeLaPantalla[];
  /** El último día en que alguien vino; nulo en el primer día de la cuadrilla. */
  ultimoConGente: { fecha: string; personas: string[] } | null;
  /** Sin días anteriores, desde qué día posterior se tomó la gente (sin marcar). */
  gentePosteriorDesde: string | null;
  /** Quienes venían antes y ya no están contratados. */
  omitidas: string[];
  tarjetas: TarjetaDeLaPantalla[];
  formas: FormaDeLaPantalla[];
  /** Las siembras abiertas de la finca; no viene si no hay ninguna donde anotar. */
  siembras?: SiembraParaLabores[];
  /** Lo que este usuario dejó sin terminar de ese día. */
  borrador: BorradorDeLaPantalla | null;
  /** Los últimos siete días, con el día anotado si lo hay. */
  semana: { fecha: string; diaId: string | null }[];
  /** El horario que rige esa fecha y si quien pregunta puede decirlo cuando no hay ninguno. */
  horario: HorarioDelDiaDto;
}

export interface HorarioDelDiaDto {
  modo: 'corto' | 'todo_el_dia' | 'se_pregunta';
  horas: string | null;
  puedeResponder: boolean;
}

/** Lo que hace falta saber de la cuadrilla y su puesto antes de dar de alta a alguien desde el día. */
export interface DatosParaLasAltasDelDiaDto extends Pick<
  DatosParaLasAltasDto,
  | 'vigenteDesde'
  | 'faltaParaElPlazo'
  | 'tipoDePago'
  | 'jornadasAnteriores'
  | 'jornadasAnterioresFueraDeAlcance'
  | 'altasConJornadasAnteriores'
> {
  diaAtrasado: boolean;
}
