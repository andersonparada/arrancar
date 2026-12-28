import type { Tratamiento } from '../../dominio/pasos-y-retiros.js';
import type { RetiroDeCarneVigenteDto, RetiroDeHuevosVigenteDto } from '../dto/aplicacion-sanitaria.dto.js';

/** Los retiros de carne y de huevos de los lotes por cabezas: vale para todo el lote, no se sabe cuáles cabezas lo recibieron. */
export interface RetirosDeLotes {
  /** El que más dura entre lo vigente hasta `fecha` y que aún cubre `fecha`. */
  deCarne(loteId: string, fecha: string): Promise<RetiroDeCarneVigenteDto | null>;
  /** Lo mismo, de huevos. */
  deHuevos(loteId: string, fecha: string): Promise<RetiroDeHuevosVigenteDto | null>;
  /**
   * Lo que las aplicaciones vigentes del lote posteriores a `fecha` dicen haber tratado, sumando las del mismo producto y
   * día (aplicadas por tandas).
   */
  tratamientosPosteriores(loteId: string, fecha: string): Promise<Tratamiento[]>;
}
