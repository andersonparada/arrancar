import { formatearOpcion } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_TIPO } from './edicion-de-concepto-de-caja';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { ConceptoDeCaja } from '../../servicios/conceptos-de-caja.api';

/** Lo que muestra la tarjeta del concepto de caja además de nombre, ya con formato. */
export const detallesDeConceptoDeCaja = (registro: ConceptoDeCaja): DetalleDeRegistro[] => [
  { etiqueta: 'Tipo', valor: formatearOpcion(OPCIONES_DE_TIPO, registro.tipo) },
];
