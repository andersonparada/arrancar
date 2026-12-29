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
  huella: string;
  exigeMotivo: boolean;
  puedeCerrar: boolean;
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
  glosa: string;
  /** Nulo sin el permiso de ver reportes. */
  total: string | null;
}

export interface EjercicioReabiertoDto {
  ejercicio: number;
  partidasAnuladas: string[];
  reversasEnAjustes: ReversaDelEjercicioDto[];
}
