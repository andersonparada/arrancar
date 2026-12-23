import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PoliticaDeTrabajadores } from '../../puertos/puertos-de-la-ficha.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

export interface LecturaDeDevolucion {
  consultas: Pick<ConsultasDeDescuentos, 'seDevuelvenConElFiniquito'>;
  finiquito: Pick<PoliticaDeTrabajadores, 'finiquitoHabilitado'>;
}

/**
 * De cuáles de esos descuentos un reintegro se devuelve con el finiquito (§37.31, 4). La usan quien acepta el reintegro y
 * quien ofrece la opción en la pantalla, para que nunca digan cosas distintas.
 */
export async function losQueSeDevuelvenConElFiniquito(
  { consultas, finiquito }: LecturaDeDevolucion,
  operador: Operador,
  ids: string[],
): Promise<Set<string>> {
  return consultas.seDevuelvenConElFiniquito(ids, await finiquito.finiquitoHabilitado(operador));
}
