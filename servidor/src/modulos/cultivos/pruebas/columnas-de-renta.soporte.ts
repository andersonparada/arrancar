import type { RentaEnEspecie } from '../dominio/renta-en-especie.js';

const SIN_RENTA = {
  ...{ contratoId: null, mes: null, cantidad: null, articuloId: null, valorUnitario: null },
  ...{ formaDeRenta: null, periodicidad: null, porcentajeDeCosecha: null, unidad: null },
};

/** Las columnas de la renta como las devuelve la consulta: la marca de una vez por ciclo es interna. */
export function columnasDeRenta(renta: RentaEnEspecie | null) {
  if (!renta) return SIN_RENTA;
  const { unaVezPorCiclo, ...campos } = renta;
  return campos;
}
