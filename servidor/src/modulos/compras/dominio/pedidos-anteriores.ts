export interface PedidoRepetible {
  descripcion: string;
  articuloId: string | null;
  unidadId: string | null;
}

const MAXIMO = 12;

const claveDe = ({ articuloId, unidadId, descripcion }: PedidoRepetible) =>
  `${articuloId ?? descripcion.trim().toLowerCase()}|${unidadId ?? ''}`;

/** Lo último que se pidió de cada cosa, sin repetidos; de la lista ya ordenada de lo más nuevo a lo más viejo. */
export function loUltimoDeCadaCosa<Pedido extends PedidoRepetible>(pedidos: readonly Pedido[]): Pedido[] {
  const vistos = new Map<string, Pedido>();
  for (const pedido of pedidos) if (!vistos.has(claveDe(pedido))) vistos.set(claveDe(pedido), pedido);
  return [...vistos.values()].slice(0, MAXIMO);
}
