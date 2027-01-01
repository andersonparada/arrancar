import { formatearCostoUnitario, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { ProductoDeLote } from '../../servicios/lotes.api';
import { aDiezmilesimas } from '../cantidades';
import { unidadEnSingular } from '@/modulos/core/utilidades/unidades';
import { cantidadCon } from './textos-de-varios';

/** Lo que se cobraría al precio del día del lote, con el que se repartió el costo. */
export const ventaEsperada = ({ precioUsado, cantidadEnBase }: ProductoDeLote): number | null =>
  precioUsado ? Math.round(Number(precioUsado) * Number(cantidadEnBase) * 100) / 100 : null;

function dineroDe(producto: ProductoDeLote): DetalleDeRegistro[] {
  // El servidor divide entre lo que salió en la unidad anotada, no en la de la bodega.
  const { costo, costoPorUnidad, unidadNombre } = producto;
  if (costo === undefined) return [];
  const venta = ventaEsperada(producto);
  return [
    { etiqueta: 'Costo', valor: formatearMonto(costo) },
    {
      etiqueta: `Costo por ${unidadEnSingular(unidadNombre)}`,
      valor: costoPorUnidad ? formatearCostoUnitario(costoPorUnidad) : '—',
    },
    ...(venta === null ? [] : [{ etiqueta: 'Venta esperada', valor: formatearMonto(venta) }]),
  ];
}

export function detallesDeProducto(producto: ProductoDeLote): DetalleDeRegistro[] {
  const { cantidadBuena, cantidadDanada, unidadNombre, loteCodigo, venceEl } = producto;
  const danada = aDiezmilesimas(cantidadDanada) > 0;
  return [
    { etiqueta: 'Salió bien', valor: cantidadCon(cantidadBuena, unidadNombre) },
    ...(danada ? [{ etiqueta: 'Se dañó', valor: cantidadCon(cantidadDanada, unidadNombre) }] : []),
    ...dineroDe(producto),
    ...(loteCodigo ? [{ etiqueta: 'Código de lote', valor: loteCodigo }] : []),
    ...(venceEl ? [{ etiqueta: 'Vence', valor: formatearFecha(venceEl) }] : []),
  ];
}
