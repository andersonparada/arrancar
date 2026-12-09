import { formatearCantidad, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_TIPO, OPCIONES_DE_UNIDAD_DE_DOSIS } from './edicion-de-producto-sanitario';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { ProductoSanitario } from '../../servicios/productos-sanitarios.api';

const diasDeRetiro = (dias: number) => (dias === 0 ? 'Sin retiro' : `${dias} ${dias === 1 ? 'día' : 'días'}`);

const dosis = (registro: ProductoSanitario) =>
  registro.dosisSugerida === null
    ? formatearTexto(null)
    : `${formatearCantidad(registro.dosisSugerida)} ${formatearOpcion(OPCIONES_DE_UNIDAD_DE_DOSIS, registro.unidadDeDosis)}`;

/** Lo que muestra la tarjeta del producto sanitario además de nombre, ya con formato. */
export const detallesDeProductoSanitario = (registro: ProductoSanitario): DetalleDeRegistro[] => [
  { etiqueta: 'Tipo', valor: formatearOpcion(OPCIONES_DE_TIPO, registro.tipo) },
  { etiqueta: 'Principio activo', valor: formatearTexto(registro.principioActivo) },
  { etiqueta: 'Retiro de leche', valor: diasDeRetiro(registro.diasDeRetiroDeLeche) },
  { etiqueta: 'Retiro de carne', valor: diasDeRetiro(registro.diasDeRetiroDeCarne) },
  { etiqueta: 'Dosis sugerida', valor: dosis(registro) },
  { etiqueta: 'Artículo', valor: formatearTexto(registro.articuloNombre) },
];
