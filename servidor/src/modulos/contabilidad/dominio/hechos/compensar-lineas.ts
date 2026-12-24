import { auxiliaresDeLinea, type LineaSinNumerar } from '../partida-automatica.js';

/**
 * Compensa el debe con el haber de las líneas de la misma cuenta, centro de costo y auxiliares: lo que queda es lo que de verdad cambia
 * de cuenta. Una reclasificación entre dos conceptos que van a la misma cuenta no deja ninguna línea.
 */
export function compensarLineas(lineas: readonly LineaSinNumerar[]): LineaSinNumerar[] {
  const netas = new Map<string, LineaSinNumerar>();
  for (const linea of lineas) {
    const llave = auxiliaresDeLinea(linea).join('|');
    const previa = netas.get(llave);
    const diferencia = (previa ? previa.debe - previa.haber : 0) + linea.debe - linea.haber;
    // La línea neta conserva el rol y la llave de la última del lado que queda.
    const delLado = diferencia > 0 === linea.debe > 0 || !previa ? linea : previa;
    netas.set(llave, {
      ...linea,
      rol: delLado.rol,
      llave: delLado.llave,
      debe: Math.max(diferencia, 0),
      haber: Math.max(-diferencia, 0),
    });
  }
  return [...netas.values()].filter(({ debe, haber }) => debe > 0 || haber > 0);
}
