/** Reparte las filas de una consulta por lote según su clave, conservando el orden en que llegaron. */
export function agrupar<Fila, Valor = Fila>(
  filas: readonly Fila[],
  claveDe: (fila: Fila) => string,
  valorDe: (fila: Fila) => Valor = (fila) => fila as unknown as Valor,
): Map<string, Valor[]> {
  const grupos = new Map<string, Valor[]>();
  for (const fila of filas) {
    const clave = claveDe(fila);
    const grupo = grupos.get(clave) ?? [];
    grupo.push(valorDe(fila));
    grupos.set(clave, grupo);
  }
  return grupos;
}
