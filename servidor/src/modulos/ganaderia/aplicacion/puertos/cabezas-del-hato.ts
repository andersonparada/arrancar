import type { FaltanteDelConteoDto } from '../dto/conteo.dto.js';
import type { CabezasDePotrero, CorteDeCabezas, MovimientoDeCabezas } from '../../dominio/cabezas-del-hato.js';
import type { FilaDeCabezas } from '../../dominio/diferencias-de-conteo.js';
import type { CorteDeExistencias } from '../../dominio/existencias-del-hato.js';

/**
 * Lo que el hato tenía en una finca al final de un día (`diseno-ganaderia.md` §22.4): de aquí sale la foto del sistema de
 * un conteo. Los reportes de cabezas de GAN-11 leen por este mismo puerto; en GAN-E1 se le suma la fuente de los lotes.
 * Una cabeza está en el hato ese día si ya había entrado (alta) y su baja vigente, si la tiene, es posterior.
 */
export interface CabezasDelHato {
  /** Las cabezas de la finca ese día, agrupadas por potrero, especie, categoría y propiedad de ese día. */
  deLaFinca(localidadId: string, fecha: string): Promise<FilaDeCabezas[]>;
  /** Los animales individuales de la finca ese día (para saber quién faltó en un conteo por arete). */
  animalesDeLaFinca(localidadId: string, fecha: string): Promise<FaltanteDelConteoDto[]>;
  /**
   * Las cabezas de **todas** las fincas de la empresa al final de `fecha`, con su propósito y su propiedad de ese día. No
   * limita por finca: quien la usa deja las que el operador ve (los reportes de GAN-11).
   */
  existenciasEn(fecha: string): Promise<CorteDeExistencias[]>;
  /** Lo mismo, sin propósito, para el inicial y el final del movimiento del hato. */
  cortesEn(fecha: string): Promise<CorteDeCabezas[]>;
  /** Lo que entró y salió de cada finca entre las dos fechas (incluidas), de todas las fincas de la empresa. */
  movimientosEntre(desde: string, hasta: string): Promise<MovimientoDeCabezas[]>;
  /**
   * Las cabezas en potreros de **todas** las fincas al final de `fecha`, por potrero, especie y categoría de ese día, con su
   * peso. Es la fuente de la carga animal; quien la usa deja las fincas que el operador ve.
   */
  cabezasPorPotreroEn(fecha: string): Promise<CabezasDePotrero[]>;
}
