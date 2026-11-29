/** Suma los avisos nuevos a los que ya se mostraron, sin repetir; sin novedad devuelve la misma lista. */
export function juntarAvisosDeMarcas(vistos: readonly string[], nuevos: readonly string[]): string[] {
  const faltantes = [...new Set(nuevos)].filter((mensaje) => !vistos.includes(mensaje));
  return faltantes.length === 0 ? [...vistos] : [...vistos, ...faltantes];
}
