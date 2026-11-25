/** Reparte los elementos en grupos según su llave, en el orden en que aparece cada llave. */
export function agruparPor<Elemento, Llave>(
  elementos: readonly Elemento[],
  llaveDe: (elemento: Elemento) => Llave,
): Map<Llave, Elemento[]> {
  const grupos = new Map<Llave, Elemento[]>();
  for (const elemento of elementos) {
    const llave = llaveDe(elemento);
    grupos.set(llave, [...(grupos.get(llave) ?? []), elemento]);
  }
  return grupos;
}
