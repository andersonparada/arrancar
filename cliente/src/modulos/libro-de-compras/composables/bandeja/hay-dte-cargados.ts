/**
 * Si alguna vez se cargó un DTE. Solo se pregunta cuando los pendientes, sin filtros, salen vacíos: ahí se distingue
 * «todavía no hay DTE» de «ya no queda ninguno por registrar». Si no se puede saber, no se afirma que nunca hubo.
 */
export async function hayDteCargados(
  estado: string,
  pendientes: number,
  contarTodos: () => Promise<{ total: number }>,
): Promise<boolean> {
  if (estado !== 'pendiente' || pendientes > 0) return true;
  try {
    return (await contarTodos()).total > 0;
  } catch {
    return true;
  }
}
