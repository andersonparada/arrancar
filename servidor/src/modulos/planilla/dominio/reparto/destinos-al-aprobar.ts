import type { DestinoDeLabor } from '../datos-de-labor.js';
import type { DestinoDelCosto } from '../datos-de-puesto.js';
import { destinoDeLaLabor } from './destinos.js';

/** Lo trabajado sin siembra: adónde lo mandó el cálculo y qué dice hoy su labor. */
export interface DestinoRepartido {
  labor: string;
  destinoDeLaLabor: DestinoDeLabor | null;
  destino: DestinoDelCosto;
  moduloDeRubro: 'cultivos' | 'ganaderia' | null;
}

/** Sin destino en la labor el costo va al de la persona: de él solo se sabe que no es de ningún módulo. */
function quedoViejo({ destinoDeLaLabor: labor, destino, moduloDeRubro }: DestinoRepartido, conCultivos: boolean) {
  const esperado = labor === 'comun_del_campo' && conCultivos ? 'cultivos' : null;
  if (moduloDeRubro !== esperado) return true;
  return labor !== null && destino !== destinoDeLaLabor(labor, destino);
}

/** Las labores cuyo reparto guardado no es el que daría hoy el cálculo, sin repetir. */
export function laboresConOtroDestino(repartidos: DestinoRepartido[], conCultivos: boolean): string[] {
  const viejos = repartidos.filter((repartido) => quedoViejo(repartido, conCultivos));
  return [...new Set(viejos.map(({ labor }) => labor))];
}
