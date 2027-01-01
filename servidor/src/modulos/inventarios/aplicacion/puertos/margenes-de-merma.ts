import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { ArticuloDelMargen, MargenRevisado } from '../../dominio/margen-de-merma.js';
import type { MargenDeMermaDto } from '../dto/margen-de-merma.dto.js';

/** El umbral del aviso de merma alta de la empresa; nulo si no quiere el aviso. */
export interface UmbralDelAvisoDeMerma {
  paraEmpresa(contexto: ContextoEmpresa): Promise<number | null>;
}

export type MargenGuardado = MargenRevisado & { id: string };

/** Lo que ya cubren los márgenes sin anular en unas fechas. */
export interface CoberturaDeMargen extends Pick<ArticuloDelMargen, 'articuloId' | 'bodegaId'> {
  articuloNombre: string;
}

export interface RepositorioDeMargenes {
  /** Toma el candado de los márgenes de la empresa hasta el fin de la transacción. */
  bloquear(contexto: ContextoEmpresa): Promise<void>;
  cubiertosEntre(valeDesde: string, valeHasta: string): Promise<CoberturaDeMargen[]>;
  agregar(margen: MargenGuardado): Promise<void>;
  anular(id: string, cambio: { usuarioId: string; ahora: Date; motivo: string }): Promise<void>;
}

export interface ConsultasDeMargenes {
  /** El estado de cada uno se calcula a la fecha `hoy`. */
  listar(hoy: string): Promise<MargenDeMermaDto[]>;
  /** @throws RecursoNoEncontrado */
  obtener(id: string, hoy: string): Promise<MargenDeMermaDto>;
}

export interface ArchivosDeDictamen {
  /**
   * Comprueba que el archivo es un dictamen de la empresa que el usuario subió o que ya respalda otro porcentaje.
   * @throws RecursoNoEncontrado
   */
  reclamar(archivoId: string, usuarioId: string): Promise<void>;
}

/** Los regímenes de la empresa a una fecha; nulos si no tiene datos fiscales. */
export interface RegimenesDeLaEmpresa {
  regimenesEn(fecha: string): Promise<{ iva: string | null; isr: string | null }>;
}
