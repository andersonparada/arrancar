/**
 * Qué parcelas cubre un contrato. Toda la renta en especie lo pregunta aquí, para que la división de parcelas (PA-DIV:
 * el contrato del terreno cubre sus divisiones) lo cambie en un solo lugar.
 */
export function contratoCubre(contrato: { parcelaIds: readonly string[] }, parcelaId: string): boolean {
  return contrato.parcelaIds.includes(parcelaId);
}

/** Si el contrato cubre alguna de las parcelas. */
export function contratoCubreAlguna(
  contrato: { parcelaIds: readonly string[] },
  parcelaIds: readonly string[],
): boolean {
  return parcelaIds.some((parcelaId) => contratoCubre(contrato, parcelaId));
}
