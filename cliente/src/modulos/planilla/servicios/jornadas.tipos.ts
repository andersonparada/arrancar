import type { ClaseDeCuadrilla, DatoDelPlazo } from './cuadrillas.api';
import type { TipoDePago } from './puestos.api';
import type { PersonaDeAltaRapida } from './trabajadores.api';

export type SituacionDeJornada =
  'sin_repartir' | 'repartida' | 'en_planilla_calculada' | 'en_planilla_cerrada' | 'de_contratista' | 'anulada';

export type FormaDePago = 'dia' | 'tarea' | 'dia_y_tarea' | 'sueldo';

export interface AsistenteDeJornada {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  jornales: '0.5' | '1';
  unidades: string | null;
  sePagaPor: FormaDePago;
  altaEnElReparto: boolean;
}

export interface Jornada {
  id: string;
  cuadrillaId: string;
  /** `null` si la cuadrilla es de una localidad que quien mira no ve. */
  cuadrilla: string | null;
  clase: ClaseDeCuadrilla;
  localidadId: string;
  localidadNombre: string | null;
  grupoDePagoId: string | null;
  fecha: string;
  personas: number;
  jornales: string;
  unidades: string | null;
  unidad: string | null;
  conceptoDeUnidadesId: string | null;
  situacion: SituacionDeJornada;
  /** Es también la versión del reparto. */
  repartidaEn: string | null;
  repartidaPorNombre: string | null;
  tarifaDiaria: string | null;
  tarifaPorUnidad: string | null;
  montoEsperado: string | null;
  estado: 'vigente' | 'anulada';
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** Solo en la respuesta de una jornada. */
  asistentes?: AsistenteDeJornada[];
  /** Personas del reparto que quien mira no ve: se cuentan y no se nombran. */
  asistentesQueNoVe?: number;
}

export interface ListaDeJornadas {
  jornadas: Jornada[];
  totales: {
    personas: number;
    jornales: string;
    unidades: { unidad: string; cantidad: string }[];
    montoEsperado: string | null;
  };
}

export interface FiltroDeJornadas {
  desde?: string;
  hasta?: string;
  cuadrillaId?: string;
  reparto?: 'pendiente' | 'repartida';
}

/** Lo que se escribe al anotar una jornada: sin nombres. */
export interface DatosDeJornada {
  localidadId: string;
  fecha: string;
  personas: number;
  jornales: string | null;
  unidades: string | null;
  observaciones: string | null;
}

export interface CuadrillaParaAnotar {
  id: string;
  nombre: string;
  clase: ClaseDeCuadrilla;
  localidadId: string;
  unidad: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  ultimaJornada: string | null;
}

export interface OpcionesDeJornada {
  cuadrillas: CuadrillaParaAnotar[];
  localidades: { id: string; nombre: string }[];
  jornadasEnOtraLocalidad: boolean;
}

export interface PersonaDelReparto {
  trabajadorId?: string;
  personaNueva?: PersonaDeAltaRapida;
  jornales: '0.5' | '1';
  unidades: string | null;
  sePagaPor?: 'dia' | 'tarea' | 'dia_y_tarea';
  /** De quien se da de alta, si empezó antes del día de la jornada. */
  primerDia?: string;
  motivoDelPrimerDia?: string | null;
}

export interface DatosDeReparto {
  /** El `repartidaEn` que vio la pantalla. */
  repartidaEn: string | null;
  asistentes: PersonaDelReparto[];
  claveDeIdempotencia: string;
}

export interface PersonaSugerida {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  tipoDePago: TipoDePago;
  cobraLasUnidades: boolean;
  estuvoEnLaUltima: boolean;
  /** Jornales que ya tiene ese día, `"0.00"` a `"1.00"`. */
  registrado: string;
  conAusencia: boolean;
}

/** Lo que conviene saber antes de llenar los datos de una persona nueva. */
export interface DatosParaLasAltas {
  cuadrillaId: string;
  fecha: string;
  vigenteDesde: string;
  faltaParaElPlazo: DatoDelPlazo[];
  jornadasAnteriores: { jornadaId: string; fecha: string; personas: number }[];
  jornadasAnterioresFueraDeAlcance: number;
  altasConJornadasAnteriores: 'avisar' | 'bloquear';
  tipoDePago: TipoDePago | null;
  cobraLasUnidades: boolean;
  jornadaAntigua: boolean;
}

/** Alguien ya registrado que no trabaja aquí ese día. */
export interface PersonaFueraDeLaFecha {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  trabajaDesde: string | null;
  terminoEl: string | null;
}

export interface AvisoDeJornada {
  codigo: string;
  mensaje: string;
  personas?: string[];
}

export interface RespuestaDeJornada {
  jornada: Jornada;
  avisos: AvisoDeJornada[];
}

/** Una jornada de cuadrilla que la planilla todavía no paga. */
export interface JornadaPendiente {
  jornadaId: string;
  cuadrilla: string;
  fecha: string;
  personas: number;
  pendiente: 'sin_repartir' | 'sin_repartir_anterior' | 'sin_calcular';
  /** Falso para quien aprueba cuando la jornada es de una localidad que no ve: se le nombra, pero no la reparte. */
  seVe: boolean;
}

export interface JornadasDeLaPlanilla {
  alAprobar: 'bloquear' | 'avisar';
  jornadas: JornadaPendiente[];
  /** Las de localidades que quien mira no ve: se cuentan y no se nombran. */
  fueraDeSuAlcance: number;
}
