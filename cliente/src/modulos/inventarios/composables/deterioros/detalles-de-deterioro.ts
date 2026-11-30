import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearCantidadDeInventario,
  formatearCostoUnitario,
  formatearFecha,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import type { ClaseDeDeterioro, Deterioro, EstadoDeDeterioro } from '../../servicios/deterioros.api';

export const ETIQUETAS_DE_CLASE_DE_DETERIORO: Record<ClaseDeDeterioro, string> = {
  deterioro: 'Deterioro',
  reversion: 'Reversión',
};

export const ETIQUETAS_DE_ESTADO_DE_DETERIORO: Record<EstadoDeDeterioro, string> = {
  vigente: 'Vigente',
  anulado: 'Anulado',
};

/** «Deterioro n.º 3: Harina». */
export const tituloDeDeterioro = (deterioro: Pick<Deterioro, 'clase' | 'numero' | 'articuloNombre'>): string =>
  `${ETIQUETAS_DE_CLASE_DE_DETERIORO[deterioro.clase]} n.º ${deterioro.numero}: ${deterioro.articuloNombre}`;

/** Lo que muestra la tarjeta; lo que el usuario no puede ver (costos, existencia de toda la empresa) no aparece. */
export function detallesDeLaTarjetaDeDeterioro(deterioro: Deterioro): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(deterioro.fecha) },
    { etiqueta: 'Código', valor: deterioro.articuloCodigo },
  ];
  if (deterioro.monto !== null) detalles.push({ etiqueta: 'Monto', valor: formatearMonto(deterioro.monto) });
  if (deterioro.cantidadEvaluada !== null) {
    detalles.push({ etiqueta: 'Cantidad evaluada', valor: formatearCantidadDeInventario(deterioro.cantidadEvaluada) });
  }
  if (deterioro.valorNetoRealizableUnitario !== null) {
    detalles.push({ etiqueta: 'VNR unitario', valor: formatearCostoUnitario(deterioro.valorNetoRealizableUnitario) });
  }
  detalles.push({ etiqueta: 'Motivo', valor: deterioro.motivo, largo: true });
  if (deterioro.motivoDeAnulacion) {
    detalles.push({ etiqueta: 'Motivo de anulación', valor: deterioro.motivoDeAnulacion, largo: true });
  }
  return detalles;
}

/** Lo que se le avisa a quien acaba de registrar: qué se registró y cuánto queda estimado del artículo. */
export function avisoDeRegistro(deterioro: Deterioro): string {
  const monto = deterioro.monto === null ? '' : ` por ${formatearMonto(deterioro.monto)}`;
  const estimacion =
    deterioro.estimacionVigente === undefined
      ? ''
      : ` Estimación vigente: ${formatearMonto(deterioro.estimacionVigente)}.`;
  return `${tituloDeDeterioro(deterioro)} registrado${monto}.${estimacion}`;
}
