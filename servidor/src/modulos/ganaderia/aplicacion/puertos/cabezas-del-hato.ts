import type { FaltanteDelConteoDto } from '../dto/conteo.dto.js';
import type { FilaDeCabezas } from '../../dominio/diferencias-de-conteo.js';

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
}
