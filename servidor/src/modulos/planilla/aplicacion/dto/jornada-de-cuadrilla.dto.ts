import type { ClaseDeCuadrilla } from '../../dominio/cuadrillas/datos-de-cuadrilla.js';
import type {
  DatosEscritosDeJornada,
  EstadoDeJornada,
  FormaDePagoDelAsistente,
} from '../../dominio/cuadrillas/datos-de-jornada.js';
import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import type { PersonaDeAltaRapida } from './trabajador.dto.js';

export type SituacionDeJornada =
  'sin_repartir' | 'repartida' | 'en_planilla_calculada' | 'en_planilla_cerrada' | 'de_contratista' | 'anulada';

export interface AsistenteDeJornadaDto {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  jornales: '0.5' | '1';
  unidades: string | null;
  sePagaPor: FormaDePagoDelAsistente;
  altaEnElReparto: boolean;
}

export interface JornadaDeCuadrillaDto {
  id: string;
  cuadrillaId: string;
  /** `null` si la cuadrilla es de una localidad que el usuario no ve. */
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
  /** Es también la versión del reparto (§39.11). */
  repartidaEn: string | null;
  repartidaPor: string | null;
  repartidaPorNombre: string | null;
  /** Solo `contratista`; `null` sin `planilla.montos.ver`. */
  tarifaDiaria: string | null;
  tarifaPorUnidad: string | null;
  montoEsperado: string | null;
  estado: EstadoDeJornada;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** Solo en la respuesta de una jornada. */
  asistentes?: AsistenteDeJornadaDto[];
  /** Con los asistentes: cuántas personas del reparto quedan fuera del alcance de quien consulta. */
  asistentesQueNoVe?: number;
}

export interface TotalesDeJornadas {
  personas: number;
  jornales: string;
  unidades: Array<{ unidad: string; cantidad: string }>;
  montoEsperado: string | null;
}

export interface ListaDeJornadasDto {
  jornadas: JornadaDeCuadrillaDto[];
  totales: TotalesDeJornadas;
}

export interface FiltroDeJornadas {
  desde?: string;
  hasta?: string;
  cuadrillaId?: string;
  localidadId?: string;
  grupoDePagoId?: string;
  clase?: ClaseDeCuadrilla;
  reparto?: 'pendiente' | 'repartida';
  estado?: EstadoDeJornada;
}

export type SolicitudDeJornada = DatosEscritosDeJornada & { cuadrillaId: string; claveDeIdempotencia?: string };
export type SolicitudDeCorreccion = DatosEscritosDeJornada & { motivo: string };

export interface PersonaDelReparto {
  /** Uno de los dos: alguien que ya existe, o los datos del alta rápida. */
  trabajadorId?: string;
  personaNueva?: PersonaDeAltaRapida;
  jornales: '0.5' | '1';
  unidades: string | null;
  /** Solo para quien tiene pago mixto y unidades. */
  sePagaPor?: 'dia' | 'tarea' | 'dia_y_tarea';
  /** Solo de una persona nueva: el primer día que trabajó; por omisión, el de la jornada. */
  primerDia?: string;
  motivoDelPrimerDia?: string | null;
}

export interface SolicitudDeReparto {
  /** El `repartidaEn` que vio la pantalla (`null` si no estaba repartida). */
  repartidaEn: string | null;
  asistentes: PersonaDelReparto[];
  claveDeIdempotencia?: string;
}

export interface AvisoDeJornada {
  codigo: string;
  mensaje: string;
  personas?: string[];
}

export interface RespuestaDeJornada {
  jornada: JornadaDeCuadrillaDto;
  avisos: AvisoDeJornada[];
}

export interface OpcionesDeJornada {
  cuadrillas: Array<{
    id: string;
    nombre: string;
    clase: ClaseDeCuadrilla;
    localidadId: string;
    unidad: string | null;
    vigenteDesde: string;
    vigenteHasta: string | null;
    ultimaJornada: string | null;
  }>;
  localidades: Array<{ id: string; nombre: string }>;
  jornadasEnOtraLocalidad: boolean;
  repartoDeUnidades: 'partes_iguales' | 'segun_jornales';
  mixtoConTareas: 'tarea' | 'dia_y_tarea';
}

export interface PersonaSugeridaDto {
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
