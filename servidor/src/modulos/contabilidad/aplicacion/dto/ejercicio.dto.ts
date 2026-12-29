import type { DestinoDelResultado } from '../../dominio/cierre/destino-del-resultado.js';
import type { CifraDeCierre, HallazgoDeCierre } from '../../dominio/cierre/revision-de-cierre.js';

/** Algo que impide cerrar el año. */
export interface FaltanteDto {
  codigo: string;
  mensaje: string;
  detalles?: unknown;
}

export interface LineaDeVistaPreviaDto {
  cuentaId: string;
  codigo: string;
  nombre: string;
  debe: string;
  haber: string;
}

/** Una partida que hará el cierre, antes de escribirla. */
export interface PartidaDeVistaPreviaDto {
  tipo: 'cierre' | 'traslado';
  fecha: string;
  glosa: string;
  total: string;
  lineas: LineaDeVistaPreviaDto[];
}

/** Lo que se ve antes de cerrar un año. Sin el permiso de reportes solo vienen los faltantes. */
export interface RevisionDelEjercicioDto {
  ejercicio: number;
  faltantes: FaltanteDto[];
  hallazgos: HallazgoDeCierre[];
  cifras: CifraDeCierre[];
  partidas: PartidaDeVistaPreviaDto[];
  destino: DestinoDelResultado | null;
  /** El tipo de persona al 31 de diciembre; nulo sin datos fiscales o sin ver reportes. */
  tipoDePersona: 'individual' | 'juridica' | null;
  /** Solo si el resultado va a Capital: lo retirado y cuánto sube (o baja, con signo) el capital. */
  enCapital: { retiros: string; cambio: string } | null;
  huella: string;
  exigeMotivo: boolean;
  puedeCerrar: boolean;
}

/** Cómo está el cierre de un año. */
export interface CierreDelEjercicioDto {
  ejercicio: number;
  cerrado: boolean;
  /** Impreso o marcado definitivo: ya no se reabre. */
  definitivo: boolean;
  cerradoEn: string | null;
  partidaDeCierreId: string | null;
  partidaDeTrasladoId: string | null;
  destino: DestinoDelResultado | null;
  /** Nulo sin el permiso de ver reportes o sin constancia. */
  resultado: string | null;
}

export interface EjercicioCerradoDto {
  ejercicio: number;
  partidaDeCierreId: string | null;
  partidaDeTrasladoId: string | null;
  destino: DestinoDelResultado;
  resultado: string;
}

/** Una reversa de hechos del año que quedó en el siguiente: si se corrige el año, contaría dos veces. */
export interface ReversaDelEjercicioDto {
  partidaId: string;
  numero: number | null;
  fecha: string;
  /** Nula sin el permiso de ver partidas. */
  glosa: string | null;
  /** Nulo sin el permiso de ver reportes. */
  total: string | null;
}

export interface EjercicioReabiertoDto {
  ejercicio: number;
  partidasAnuladas: string[];
  reversasEnAjustes: ReversaDelEjercicioDto[];
}
