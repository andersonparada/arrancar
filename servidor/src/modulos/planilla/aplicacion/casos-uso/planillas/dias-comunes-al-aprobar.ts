import { HorasADestajoSinProducir, UnidadesDeMedioAsuetoSinSeparar } from '../../../dominio/asueto-a-destajo.js';
import { DiasComunesSinResolver } from '../../../dominio/dias-comunes-en-descanso.js';
import { RecargosEnDiaComunSinResolver } from '../../../dominio/recargos-en-dia-comun.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { PlanillaConDias } from '../../puertos/puertos-de-dias-comunes.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaConDias } from './vista-de-dias-comunes.js';

/**
 * No se aprueba con un día común en asueto o descanso: el pago aparte y el 50 % los manda la ley (CT arts. 121 y 128),
 * así que no se configura ni hay «aprobar de todos modos». Tampoco con un recargo en una fecha que ya es común, que
 * pagaría el recargo sin el día (QA-15).
 * Ni con horas a destajo sin lo producido o unidades de un medio asueto sin separar (PL-MED).
 * @throws DiasComunesSinResolver, RecargosEnDiaComunSinResolver, HorasADestajoSinProducir o UnidadesDeMedioAsuetoSinSeparar
 */
export async function exigirSinDiasComunes(
  { diasComunes, recargos, destajo }: Pick<DependenciasDeCalculo, 'diasComunes' | 'recargos' | 'destajo'>,
  propiedades: Readonly<PropiedadesDePlanilla>,
): Promise<void> {
  const planilla = planillaConDias(propiedades);
  const pendientes = planilla ? await diasComunes.de(planilla) : [];
  if (pendientes.length > 0) throw new DiasComunesSinResolver(pendientes);
  const sobrantes = planilla ? await recargos.de(planilla) : [];
  if (sobrantes.length > 0) throw new RecargosEnDiaComunSinResolver(sobrantes);
  if (planilla) await exigirDestajoDicho(destajo, planilla);
}

async function exigirDestajoDicho(destajo: DependenciasDeCalculo['destajo'], planilla: PlanillaConDias) {
  const { horasSinProducir, unidadesSinSeparar } = await destajo.de(planilla);
  if (horasSinProducir.length > 0) throw new HorasADestajoSinProducir(horasSinProducir);
  if (unidadesSinSeparar.length > 0) throw new UnidadesDeMedioAsuetoSinSeparar(unidadesSinSeparar);
}
