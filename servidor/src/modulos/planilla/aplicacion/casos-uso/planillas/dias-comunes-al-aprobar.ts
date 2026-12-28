import { DiasComunesSinResolver } from '../../../dominio/dias-comunes-en-descanso.js';
import { RecargosEnDiaComunSinResolver } from '../../../dominio/recargos-en-dia-comun.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaConDias } from './vista-de-dias-comunes.js';

/**
 * No se aprueba con un día común en asueto o descanso: el pago aparte y el 50 % los manda la ley (CT arts. 121 y 128),
 * así que no se configura ni hay «aprobar de todos modos». Tampoco con un recargo en una fecha que ya es común, que
 * pagaría el recargo sin el día (QA-15).
 * @throws DiasComunesSinResolver o RecargosEnDiaComunSinResolver
 */
export async function exigirSinDiasComunes(
  { diasComunes, recargos }: Pick<DependenciasDeCalculo, 'diasComunes' | 'recargos'>,
  propiedades: Readonly<PropiedadesDePlanilla>,
): Promise<void> {
  const planilla = planillaConDias(propiedades);
  const pendientes = planilla ? await diasComunes.de(planilla) : [];
  if (pendientes.length > 0) throw new DiasComunesSinResolver(pendientes);
  const sobrantes = planilla ? await recargos.de(planilla) : [];
  if (sobrantes.length > 0) throw new RecargosEnDiaComunSinResolver(sobrantes);
}
