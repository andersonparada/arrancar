import type { CambioDeVariable } from '../../core/modulos-sistema/definicion-modulo.js';
import { exigirInicioDeJornales, exigirQueNoSeCuentenDosVeces } from '../dominio/inicio-de-jornales.js';
import {
  inicioDeJornalesDeLaEmpresa,
  jornalesAnotados,
  ultimoDiaAprobadoSinCosto,
} from './persistencia/inicio-de-jornales.consulta.js';

async function revisarElInicio(inicio: string | null): Promise<void> {
  exigirInicioDeJornales(inicio, await ultimoDiaAprobadoSinCosto());
  exigirQueNoSeCuentenDosVeces(inicio, await jornalesAnotados());
}

export async function alCambiarElInicioDeJornales({ valorNuevo }: CambioDeVariable): Promise<void> {
  await revisarElInicio(valorNuevo as string | null);
}

/**
 * Al pasar a «De Planilla», la fecha que ya estaba puesta pudo quedar detrás de lo aprobado o anotado después. Al
 * volver a «De Cultivos» no puede haber días de la cuadrilla.
 */
export async function alCambiarElOrigenDeJornales({ valorNuevo }: CambioDeVariable): Promise<void> {
  if (valorNuevo === 'planilla') return revisarElInicio(await inicioDeJornalesDeLaEmpresa());
  exigirQueNoSeCuentenDosVeces(null, await jornalesAnotados());
}
