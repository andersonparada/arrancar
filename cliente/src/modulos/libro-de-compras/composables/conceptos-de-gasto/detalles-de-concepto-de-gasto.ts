import { formatearOpcion, formatearSiNo } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_TIPO_POR_OMISION } from './edicion-de-concepto-de-gasto';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { ConceptoDeGasto } from '../../servicios/conceptos-de-gasto.api';

/** Lo que solo sirve con otro módulo se muestra con él activo o si el concepto ya lo trae marcado. */
const siSirve = (etiqueta: string, marcado: boolean, activo: boolean): DetalleDeRegistro[] =>
  marcado || activo ? [{ etiqueta, valor: formatearSiNo(marcado) }] : [];

/** Lo que muestra la tarjeta del concepto de gasto además de nombre, ya con formato. */
export const detallesDeConceptoDeGasto = (
  registro: ConceptoDeGasto,
  moduloActivo: (clave: string) => boolean,
): DetalleDeRegistro[] => [
  { etiqueta: 'Tipo por omisión', valor: formatearOpcion(OPCIONES_DE_TIPO_POR_OMISION, registro.tipoPorOmision) },
  { etiqueta: 'Producto agropecuario', valor: formatearSiNo(registro.esProductoAgropecuario) },
  { etiqueta: 'Activo fijo', valor: formatearSiNo(registro.esActivoFijo) },
  ...siSirve('Inventario', registro.esInventario, moduloActivo('inventarios')),
  ...siSirve('No asignable a producción', registro.noAsignableAProduccion, moduloActivo('cultivos')),
];
