import { formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { DatosDeInsumoRegistrados } from '../../servicios/datos-de-insumos.api';
import { CATEGORIAS_TOXICOLOGICAS } from './edicion-de-datos-de-insumo';

/** Lo que muestra la tarjeta del insumo además del nombre, ya con formato. */
export const detallesDeDatosDeInsumo = (insumo: DatosDeInsumoRegistrados): DetalleDeRegistro[] => [
  { etiqueta: 'Ingrediente activo', valor: formatearTexto(insumo.ingredienteActivo) },
  { etiqueta: 'Registro', valor: formatearTexto(insumo.registro) },
  { etiqueta: 'Días de carencia', valor: formatearTexto(insumo.diasDeCarencia) },
  { etiqueta: 'Días de reingreso', valor: formatearTexto(insumo.diasDeReingreso) },
  {
    etiqueta: 'Categoría toxicológica',
    valor: formatearOpcion(CATEGORIAS_TOXICOLOGICAS, insumo.categoriaToxicologica),
  },
  { etiqueta: 'Dosis por hectárea', valor: formatearTexto(insumo.dosisPorHectarea) },
];
