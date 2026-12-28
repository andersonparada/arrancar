import { esDeDiaComun, hayQuePagarConRecargo, parteComun } from '../dominio/dias-comunes-en-descanso.js';
import type { NovedadDto } from './dto/novedad.dto.js';
import type { DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';

const conBarras = (fecha: string): string => fecha.split('-').reverse().join('/');

/** Lo anotado como día común no lleva recargo: se guarda, y la planilla no se aprueba hasta resolverlo (BONI-1). */
const avisoDe = (fecha: string): string =>
  `El ${conBarras(fecha)} es de descanso o asueto y lo trabajado se paga además con 50 % más (Código de Trabajo, arts. 121 y 128). Quedó guardado: la planilla se calcula, pero no se aprueba hasta resolverlo allí.`;

/** Marca los días y las unidades que caen en el descanso o asueto de su persona; no impide guardarlos. */
export async function avisarDiasEnDescanso(
  descansos: Pick<DescansosDeLaPersona, 'descansoDe'>,
  novedades: NovedadDto[],
): Promise<NovedadDto[]> {
  const revisadas: NovedadDto[] = [];
  for (const novedad of novedades) {
    const enDescanso = esDeDiaComun(novedad.clase) && (await pideRecargo(descansos, novedad));
    revisadas.push(enDescanso ? { ...novedad, aviso: avisoDe(novedad.fecha) } : novedad);
  }
  return revisadas;
}

async function pideRecargo(descansos: Pick<DescansosDeLaPersona, 'descansoDe'>, novedad: NovedadDto) {
  const descanso = await descansos.descansoDe(novedad.trabajadorId, novedad.fecha);
  return hayQuePagarConRecargo(descanso, parteComun([novedad], descanso));
}
