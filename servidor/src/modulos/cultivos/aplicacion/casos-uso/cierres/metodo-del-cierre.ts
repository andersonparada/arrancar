import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { MetodoDelCierre } from '../../dto/cierre.dto.js';
import type { ConfiguracionDeCierre } from '../../puertos/cierres.js';

/**
 * El método con que se mide el costo conjunto del cierre, que queda como rastro (NIIF para las Pymes 10.7 y 13.10: un
 * ciclo no se mide con dos métodos; Código de Comercio art. 368; Código Tributario art. 112). Un ciclo con cosechas usa la
 * configuración que copió en la primera (`copia_del_ciclo`). Uno que nunca tuvo cosechas copia en el ciclo la vigente y la
 * guarda como `vigente_al_cerrar`; el cierre guarda el ciclo en la misma transacción. Si se reabre y se vuelve a cerrar,
 * usa esa misma copia.
 */
export async function metodoDelCierre(
  configuracion: Pick<ConfiguracionDeCierre, 'metodoVigente'>,
  entrada: { operador: Operador; ciclo: Ciclo },
): Promise<MetodoDelCierre> {
  const { operador, ciclo } = entrada;
  const copiada = ciclo.configuracionDeCosechas;
  if (copiada !== null) return { ...copiada, origen: 'copia_del_ciclo' };
  const vigente = await configuracion.metodoVigente(operador);
  ciclo.fijarConfiguracionDeCosechas(vigente);
  return { ...vigente, origen: 'vigente_al_cerrar' };
}
