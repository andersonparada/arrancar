import type { LineaSinNumerar } from '../partida-automatica.js';

const llaveDeLinea = (linea: LineaSinNumerar) =>
  [
    linea.cuentaId,
    linea.terceroId,
    linea.cuentaBancariaId,
    linea.documentoId,
    linea.descripcion,
    linea.referenciaReservada,
  ].join('|');

/**
 * Compensa el debe con el haber de las líneas de la misma cuenta y auxiliares: lo que queda es lo que de verdad cambia
 * de cuenta. Una reclasificación entre dos conceptos que van a la misma cuenta no deja ninguna línea.
 */
export function compensarLineas(lineas: readonly LineaSinNumerar[]): LineaSinNumerar[] {
  const netas = new Map<string, LineaSinNumerar>();
  for (const linea of lineas) {
    const llave = llaveDeLinea(linea);
    const previa = netas.get(llave);
    const diferencia = (previa ? previa.debe - previa.haber : 0) + linea.debe - linea.haber;
    netas.set(llave, { ...linea, debe: Math.max(diferencia, 0), haber: Math.max(-diferencia, 0) });
  }
  return [...netas.values()].filter(({ debe, haber }) => debe > 0 || haber > 0);
}
