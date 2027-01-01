import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import type { ControlDePeriodosParaVentas } from '../../puertos/puertos-de-documentos.js';

export interface DependenciasDelMesCerrado {
  periodosContables: PeriodosContables;
  control: ControlDePeriodosParaVentas;
}

/**
 * Dónde quedará la partida de un documento cuyo mes ya cerró en Contabilidad. `null` con el mes abierto, sin
 * Contabilidad, o con el mes ya declarado: ahí manda el aviso de la declaración.
 */
export async function partidaDeUnMesCerrado(
  { periodosContables, control }: DependenciasDelMesCerrado,
  operador: Operador,
  fechaEmision: string,
): Promise<string | null> {
  const estado = await periodosContables.estadoDe(operador, fechaEmision);
  if (estado.abierta) return null;
  const { declarado } = await control.estadoDe(primerDiaDelMes(fechaEmision), false);
  return declarado ? null : estado.primerDiaAbierto;
}
