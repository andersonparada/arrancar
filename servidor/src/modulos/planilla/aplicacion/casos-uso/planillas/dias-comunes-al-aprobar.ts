import { DiasComunesSinResolver } from '../../../dominio/dias-comunes-en-descanso.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaConDias } from './vista-de-dias-comunes.js';

/**
 * No se aprueba con un día común en asueto o descanso: el pago aparte y el 50 % los manda la ley (CT arts. 121 y 128),
 * así que no se configura ni hay «aprobar de todos modos».
 * @throws DiasComunesSinResolver
 */
export async function exigirSinDiasComunes(
  { diasComunes }: Pick<DependenciasDeCalculo, 'diasComunes'>,
  propiedades: Readonly<PropiedadesDePlanilla>,
): Promise<void> {
  const planilla = planillaConDias(propiedades);
  const pendientes = planilla ? await diasComunes.de(planilla) : [];
  if (pendientes.length > 0) throw new DiasComunesSinResolver(pendientes);
}
