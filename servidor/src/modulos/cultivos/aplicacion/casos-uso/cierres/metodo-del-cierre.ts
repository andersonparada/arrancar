import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MetodoDelCierre } from '../../dto/cierre.dto.js';
import type { ConfiguracionDeCierre } from '../../puertos/cierres.js';

/**
 * El método con que se mide el costo conjunto del cierre, para dejarlo como rastro (NIIF para las Pymes 10.7: un ciclo no
 * se mide con dos métodos). Hoy sale de la configuración vigente al cerrar; cuando CU-7f copie la configuración en el
 * ciclo, un ciclo con copia usará esa (`copia_del_ciclo`) y uno sin cosechas copiará la vigente en la misma transacción.
 */
export async function metodoDelCierre(
  configuracion: Pick<ConfiguracionDeCierre, 'metodoVigente'>,
  operador: Operador,
): Promise<MetodoDelCierre> {
  const vigente = await configuracion.metodoVigente(operador);
  return { ...vigente, origen: 'vigente_al_cerrar' };
}
