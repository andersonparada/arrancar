import type { CambioDeVariable } from '../../core/modulos-sistema/definicion-modulo.js';
import { exigirInicioDeJornales } from '../dominio/inicio-de-jornales.js';
import { inicioDeJornalesDeLaEmpresa, ultimoDiaAprobadoSinCosto } from './persistencia/inicio-de-jornales.consulta.js';

export async function alCambiarElInicioDeJornales({ valorNuevo }: CambioDeVariable): Promise<void> {
  exigirInicioDeJornales(valorNuevo as string | null, await ultimoDiaAprobadoSinCosto());
}

/** Al pasar a «De Planilla», la fecha que ya estaba puesta pudo quedar detrás de planillas aprobadas después. */
export async function alCambiarElOrigenDeJornales({ valorNuevo }: CambioDeVariable): Promise<void> {
  if (valorNuevo !== 'planilla') return;
  exigirInicioDeJornales(await inicioDeJornalesDeLaEmpresa(), await ultimoDiaAprobadoSinCosto());
}
