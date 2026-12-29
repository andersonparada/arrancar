import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearCantidadDeInventario,
  formatearFecha,
  formatearMonto,
  formatearTexto,
} from '@/modulos/core/utilidades/formato';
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
      valor: `${formatearCantidadDeInventario(sinCeros(lote.cantidadPreparada))} ${lote.unidadNombre}`,
    },
    { etiqueta: 'Ingredientes de', valor: lote.bodegaDeInsumosNombre },
    { etiqueta: 'Entró a', valor: lote.bodegaDeProductoNombre },
    { etiqueta: 'Código de lote', valor: formatearTexto(lote.loteCodigo) },
    { etiqueta: 'Vence', valor: lote.venceEl ? formatearFecha(lote.venceEl) : '—' },
    ...(lote.motivoDeAnulacion ? [{ etiqueta: 'Anulado porque', valor: lote.motivoDeAnulacion }] : []),
  ];
}

const montoONada = (monto: string | null | undefined): string => (monto ? formatearMonto(monto) : '—');

/** Con un cambio puesto al día, «Total» queda como lo que costó al guardar y se muestra lo que cuesta ahora. */
function detallesDelCambio(costos: NonNullable<Lote['costos']>): DetalleDeRegistro[] {
  const { cambiosPuestosAlDia, costoActual, costoActualPorUnidad } = costos;
  if (!Number(cambiosPuestosAlDia ?? 0)) return [];
  return [
    { etiqueta: 'Cambios de costo puestos al día', valor: montoONada(cambiosPuestosAlDia) },
    { etiqueta: 'Costo actual', valor: montoONada(costoActual) },
    { etiqueta: 'Cada uno ahora', valor: montoONada(costoActualPorUnidad) },
  ];
}

export function detallesDeCostos(costos: NonNullable<Lote['costos']>): DetalleDeRegistro[] {
  const cambios = detallesDelCambio(costos);
  return [
    { etiqueta: 'Ingredientes', valor: formatearMonto(costos.costoDeInsumos) },
    { etiqueta: 'Sueldos', valor: formatearMonto(costos.manoDeObra) },
    { etiqueta: 'Gas y otros', valor: formatearMonto(costos.gastosIndirectos) },
    { etiqueta: cambios.length ? 'Total al guardar' : 'Total', valor: formatearMonto(costos.costoTotal) },
    { etiqueta: cambios.length ? 'Cada uno al guardar' : 'Cada uno', valor: montoONada(costos.costoPorUnidad) },
    ...cambios,
    { etiqueta: 'Lo normal habría sido', valor: formatearMonto(costos.costoEsperado) },
  ];
}

export const avisoDePendiente = (costos: NonNullable<Lote['costos']>): string | null =>
  Number(costos.porPonerAlDia ?? 0)
    ? 'El costo de lo que usó este lote cambió después y todavía no está en estas cifras. ' +
      'Póngalo al día en «Costos por poner al día».'
    : null;
