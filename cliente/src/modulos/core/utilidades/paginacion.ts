/** El texto del pie de una lista paginada: qué filas se ven. La página empieza en 1. */
export function rangoMostrado(pagina: number, limite: number, total: number): string {
  if (total === 0) return '0 de 0';
  const desde = (pagina - 1) * limite + 1;
  return `${Math.min(desde, total)} a ${Math.min(pagina * limite, total)} de ${total}`;
}

export const cantidadDePaginas = (total: number, limite: number): number => Math.max(1, Math.ceil(total / limite));
