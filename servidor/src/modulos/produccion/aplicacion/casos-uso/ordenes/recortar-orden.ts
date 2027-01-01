import type { OrdenDto, VistaDeOrdenes } from '../../dto/orden.dto.js';

/** Sin ver costos, la ficha sale sin un solo monto. */
export function ordenParaVer(orden: OrdenDto, { verCostos }: VistaDeOrdenes): OrdenDto {
  if (verCostos) return orden;
  const { costos: _costos, consumos, productos, ...resto } = orden;
  return {
    ...resto,
    consumos: consumos.map(({ costo: _costo, ...consumo }) => consumo),
    productos: productos.map(
      ({ costo: _c, costoPorUnidad: _u, precioUsado: _p, origenDelPrecio: _o, ...producto }) => producto,
    ),
  };
}
