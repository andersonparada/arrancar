import type { DatosDeNovedad } from '../dominio/datos-de-novedad.js';
import {
  FechaNoEsDescansoNiAsueto,
  TrabajoEnDescansoEnFechaFutura,
  TrabajoEnDescansoYaAnotado,
} from '../dominio/errores-de-novedad.js';
import type { DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';

/** Centésimas de día común que caben junto a las horas con recargo: medio en un medio asueto; ninguno en los demás. */
export async function diasQueAdmiteElDescanso(
  descansos: DescansosDeLaPersona,
  { trabajadorId, fecha }: Pick<DatosDeNovedad, 'trabajadorId' | 'fecha'>,
): Promise<number> {
  return (await descansos.descansoDe(trabajadorId, fecha)) === 'mas_de_medio_dia' ? 50 : 0;
}

/**
 * El trabajo en descanso o asueto que se escribe en «Novedades»: la fecha ya llegó, debe serlo para esa persona y no
 * estar ya anotado, ni en El día de la cuadrilla (se paga desde allí) ni antes aquí, para no pagarlo dos veces.
 * @throws TrabajoEnDescansoEnFechaFutura, FechaNoEsDescansoNiAsueto, TrabajoEnDescansoYaAnotado
 */
export async function exigirTrabajoEnDescanso(
  descansos: DescansosDeLaPersona,
  { trabajadorId, fecha }: Pick<DatosDeNovedad, 'trabajadorId' | 'fecha'>,
  { enElLote, hoy }: { enElLote: boolean; hoy: string },
): Promise<void> {
  if (fecha > hoy) throw new TrabajoEnDescansoEnFechaFutura();
  if ((await descansos.descansoDe(trabajadorId, fecha)) === 'no') throw new FechaNoEsDescansoNiAsueto();
  const { enElDia, enNovedades } = await descansos.yaAnotado(trabajadorId, fecha);
  if (enElDia) {
    throw new TrabajoEnDescansoYaAnotado(
      'Ese trabajo ya está anotado en El día de la cuadrilla. Se paga desde los pendientes de la planilla, con «Pagar con recargo»; lo resuelve quien puede corregir días anotados y ver montos.',
    );
  }
  if (enNovedades || enElLote) {
    throw new TrabajoEnDescansoYaAnotado('El trabajo en descanso o asueto de esa persona y fecha ya está anotado.');
  }
}
