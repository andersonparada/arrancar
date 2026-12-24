/** Lo que se le dice a quien corre la orden; un `AggregateError` de conexión llega sin mensaje propio. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof AggregateError && !error.message) return error.errors.map(mensajeDeError).join('\n');
  return error instanceof Error ? error.message : String(error);
}
