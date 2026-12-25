import type { DatosDeNovedad } from '../dominio/datos-de-novedad.js';
import { FechaNoEsDescansoNiAsueto, TrabajoEnDescansoYaAnotado } from '../dominio/errores-de-novedad.js';
import type { DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';

/**
 * El trabajo en descanso o asueto que se escribe en «Novedades»: la fecha debe serlo para esa persona y no estar ya
 * anotado, ni en El día de la cuadrilla (se paga desde allí) ni antes aquí, para no pagarlo dos veces.
 * @throws FechaNoEsDescansoNiAsueto, TrabajoEnDescansoYaAnotado
 */
export async function exigirTrabajoEnDescanso(
  descansos: DescansosDeLaPersona,
  { trabajadorId, fecha }: Pick<DatosDeNovedad, 'trabajadorId' | 'fecha'>,
  enElLote: boolean,
): Promise<void> {
  if (!(await descansos.esDescansoOAsueto(trabajadorId, fecha))) throw new FechaNoEsDescansoNiAsueto();
  const { enElDia, enNovedades } = await descansos.yaAnotado(trabajadorId, fecha);
  if (enElDia) {
    throw new TrabajoEnDescansoYaAnotado(
      'Ese trabajo ya está en El día de la cuadrilla: atiéndalo allí con «Pagar con recargo».',
    );
  }
  if (enNovedades || enElLote) {
    throw new TrabajoEnDescansoYaAnotado('El trabajo en descanso o asueto de esa persona y fecha ya está anotado.');
  }
}
