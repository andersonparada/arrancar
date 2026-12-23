/** Los elementos por su clave, en un solo recorrido: el orden de las claves y el de cada grupo es el de llegada. */
export function agruparPor<T>(elementos: readonly T[], clave: (elemento: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const elemento of elementos) {
    const grupo = grupos.get(clave(elemento));
    if (grupo) grupo.push(elemento);
    else grupos.set(clave(elemento), [elemento]);
  }
  return grupos;
}
