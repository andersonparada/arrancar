let pendientes: { ventaId: string; avisos: string[] } | null = null;

/** Deja los avisos del servidor para que la ficha de la venta recién registrada los muestre. */
export function dejarAvisosDeLaVenta(ventaId: string, avisos: string[] = []): void {
  pendientes = avisos.length > 0 ? { ventaId, avisos } : null;
}

/** Los avisos que dejó el registro de esa venta; se entregan una sola vez. */
export function tomarAvisosDeLaVenta(ventaId: string): string[] {
  const avisos = pendientes?.ventaId === ventaId ? pendientes.avisos : [];
  pendientes = null;
  return avisos;
}
