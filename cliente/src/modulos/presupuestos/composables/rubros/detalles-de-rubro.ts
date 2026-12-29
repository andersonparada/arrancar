import { TITULOS_DE_MEDIDA } from '../presupuestos/medidas';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Rubro } from '../../servicios/rubros.api';

/** Lo que muestra la tarjeta del rubro además de nombre: lo que se sale de lo usual. */
export const detallesDeRubro = (rubro: Rubro): DetalleDeRegistro[] => [
  { etiqueta: 'Se anota en', valor: TITULOS_DE_MEDIDA[rubro.mide], largo: true },
  ...(rubro.grupo ? [{ etiqueta: 'Grupo', valor: rubro.grupo }] : []),
  ...(rubro.mueveDinero ? [] : [{ etiqueta: 'Dinero', valor: 'No mueve dinero' }]),
  ...(rubro.pagaIva ? [] : [{ etiqueta: 'IVA', valor: 'No paga IVA' }]),
];
