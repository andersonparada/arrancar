import type { DefinicionConfiguracion } from './definicion-modulo.js';

/** Por clave de variable, cómo se lee en pantalla cada opción de su esquema. */
export type EtiquetasDeConfiguracion = Readonly<Record<string, Readonly<Record<string, string>>>>;

/**
 * Pone en cada variable de opciones fijas los nombres legibles de sus opciones. Las opciones mismas salen del
 * esquema Zod; aquí solo se nombran (una prueba exige una etiqueta por opción y ninguna de más).
 * @throws Error si una etiqueta apunta a una variable que la lista no declara.
 */
export function conEtiquetas(
  variables: readonly DefinicionConfiguracion[],
  etiquetas: EtiquetasDeConfiguracion,
): DefinicionConfiguracion[] {
  const sobran = Object.keys(etiquetas).filter((clave) => !variables.some((v) => v.clave === clave));
  if (sobran.length) throw new Error(`Etiquetas de variables que no existen: ${sobran.join(', ')}.`);
  return variables.map((variable) => ({ ...variable, etiquetas: etiquetas[variable.clave] }));
}
