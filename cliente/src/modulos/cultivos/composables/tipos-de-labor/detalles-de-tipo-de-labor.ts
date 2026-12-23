import { formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';

/** Lo que muestra la tarjeta del tipo de labor además de nombre, ya con formato. */
export const detallesDeTipoDeLabor = (registro: TipoDeLabor): DetalleDeRegistro[] => [
  { etiqueta: 'Rubro', valor: formatearTexto(registro.rubroNombre) },
  { etiqueta: 'Aplica insumos', valor: formatearSiNo(registro.aplicaInsumos) },
  { etiqueta: 'Es cosecha', valor: formatearSiNo(registro.esCosecha) },
  { etiqueta: 'Es transformación (curado, secado, ensilado)', valor: formatearSiNo(registro.esTransformacion) },
  ...(registro.unidadSugerida ? [{ etiqueta: 'Unidad de pago sugerida', valor: registro.unidadSugerida }] : []),
];
