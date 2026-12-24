import type { PrecioPendiente } from '../../servicios/dias-de-cuadrilla.tipos';
import type { PrecioAPoner } from '../labores/edicion-de-precio';

/** Lo que la ventana «Poner precio» necesita: la forma, la finca y desde cuándo falta. */
export function precioAPoner(pendiente: PrecioPendiente): Omit<PrecioAPoner, 'hoy'> {
  const { formaDeLaborId: id, forma, unidad, labor, localidadId, desde } = pendiente;
  return { labor, forma: { id, forma, unidad, variante: null }, localidadId, desde };
}
