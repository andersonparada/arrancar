import type { DependenciasDeReportesDeCartera } from './dependencias.js';

/** El cliente solo se nombra: ese papel muchas veces se le entrega y no debe decir lo que deben los demás. */
export async function filtroDeCliente(
  { consultas }: DependenciasDeReportesDeCartera,
  clienteId: string | undefined,
): Promise<readonly [string, string]> {
  if (!clienteId) return ['Cliente', 'todos'];
  const cliente = await consultas.cliente(clienteId);
  return ['Cliente', cliente?.clienteNombre ?? 'no encontrado'];
}
