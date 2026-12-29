import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Lote, LoteEnLista } from '../../servicios/lotes.api';
import { sinCeros } from '../cantidades';
import { salieronDe } from './textos-de-lote';

export const detallesEnLista = (lote: LoteEnLista): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha', valor: formatearFecha(lote.fecha) },
  { etiqueta: 'Salieron', valor: salieronDe(lote) },
];

export function detallesDeLote(lote: Lote): DetalleDeRegistro[] {
  return [
    ...detallesEnLista(lote),
    {
      etiqueta: 'Preparado para',
      valor: `${formatearCantidad(sinCeros(lote.cantidadPreparada))} ${lote.unidadNombre}`,
    },
    { etiqueta: 'Ingredientes de', valor: lote.bodegaDeInsumosNombre },
    { etiqueta: 'Entró a', valor: lote.bodegaDeProductoNombre },
    { etiqueta: 'Código de lote', valor: formatearTexto(lote.loteCodigo) },
    { etiqueta: 'Vence', valor: lote.venceEl ? formatearFecha(lote.venceEl) : '—' },
    ...(lote.motivoDeAnulacion ? [{ etiqueta: 'Anulado porque', valor: lote.motivoDeAnulacion }] : []),
  ];
}

export function detallesDeCostos(costos: NonNullable<Lote['costos']>): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Ingredientes', valor: formatearMonto(costos.costoDeInsumos) },
    { etiqueta: 'Sueldos', valor: formatearMonto(costos.manoDeObra) },
    { etiqueta: 'Gas y otros', valor: formatearMonto(costos.gastosIndirectos) },
    { etiqueta: 'Total', valor: formatearMonto(costos.costoTotal) },
    { etiqueta: 'Cada uno', valor: costos.costoPorUnidad ? formatearMonto(costos.costoPorUnidad) : '—' },
    { etiqueta: 'Lo normal habría sido', valor: formatearMonto(costos.costoEsperado) },
  ];
}
