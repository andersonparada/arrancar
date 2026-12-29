import { RecetaCircular } from './errores.js';

/** Qué artículos usa como ingrediente lo que produce cada artículo. */
export type GrafoDeRecetas = ReadonlyMap<string, readonly string[]>;

/** @throws RecetaCircular si desde los ingredientes se llega al producto, directamente o por otras recetas. */
export function exigirSinCirculo(productoId: string, ingredientes: readonly string[], grafo: GrafoDeRecetas): void {
  const pendientes = [...ingredientes];
  const vistos = new Set<string>();
  while (pendientes.length > 0) {
    const articuloId = pendientes.pop()!;
    if (articuloId === productoId) throw new RecetaCircular();
    if (vistos.has(articuloId)) continue;
    vistos.add(articuloId);
    pendientes.push(...(grafo.get(articuloId) ?? []));
  }
}
