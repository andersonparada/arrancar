export type Objeto = Record<string, unknown>;

/** Llaves que nunca se copian: lo que viene de `jsonb` pasa por `JSON.parse`, que sí crea un `__proto__` propio. */
const LLAVES_PELIGROSAS = new Set(['__proto__', 'constructor', 'prototype']);

export const esObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

/** Las entradas de un objeto sin las llaves peligrosas. */
export function entradasSeguras(objeto: Objeto): [string, unknown][] {
  return Object.entries(objeto).filter(([llave]) => !LLAVES_PELIGROSAS.has(llave));
}

/** Copia profunda sobre objetos sin prototipo. */
export function copiarSinPrototipo(valor: unknown): unknown {
  if (!esObjeto(valor)) return valor;
  const copia: Objeto = Object.create(null) as Objeto;
  for (const [llave, contenido] of entradasSeguras(valor)) copia[llave] = copiarSinPrototipo(contenido);
  return copia;
}

/**
 * Mezcla `ajustes` sobre `base`: los objetos se funden hoja por hoja y cualquier otro valor reemplaza al de la base.
 * El resultado nace sin prototipo y salta `__proto__`, `constructor` y `prototype`.
 */
export function fundir(base: unknown, ajustes: unknown): unknown {
  if (!esObjeto(base) || !esObjeto(ajustes)) return copiarSinPrototipo(ajustes);
  const resultado = copiarSinPrototipo(base) as Objeto;
  for (const [llave, valor] of entradasSeguras(ajustes)) resultado[llave] = fundir(base[llave], valor);
  return resultado;
}
