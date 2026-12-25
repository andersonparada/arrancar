import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { seTrabajoEnDescanso } from '../dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import type { NovedadDto } from './dto/novedad.dto.js';
import type { DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';

const conBarras = (fecha: string): string => fecha.split('-').reverse().join('/');

/** Los días escritos a mano no llevan recargo: el pago del descanso o asueto trabajado se anota con su propia clase. */
const avisoDe = (fecha: string): string =>
  `El ${conBarras(fecha)} es de descanso o asueto y los días anotados así se pagan sin recargo. Si se trabajó, anule esa novedad y anótelo como «Trabajo en descanso o asueto» (Código de Trabajo, arts. 126 a 128).`;

/** Marca las novedades de días que caen en el descanso o asueto de su persona; no impide guardarlas. */
export async function avisarDiasEnDescanso(
  descansos: DescansosDeLaPersona,
  novedades: NovedadDto[],
): Promise<NovedadDto[]> {
  const revisadas: NovedadDto[] = [];
  for (const novedad of novedades) {
    const { clase, trabajadorId, fecha, cantidad } = novedad;
    const enDescanso =
      clase === 'dias' &&
      seTrabajoEnDescanso(await descansos.descansoDe(trabajadorId, fecha), aCentavos(cantidad ?? '0'));
    revisadas.push(enDescanso ? { ...novedad, aviso: avisoDe(fecha) } : novedad);
  }
  return revisadas;
}
