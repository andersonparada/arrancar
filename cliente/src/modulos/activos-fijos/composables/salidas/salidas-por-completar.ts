import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CostoPorCompletar, DescartePorCompletar, PorCompletar } from '../../servicios/bandeja.api';
import type { PedidoDeSalida } from './edicion-de-salida';

/** Un descarte o un costo de bien de control al que le falta algo, listo para mostrar y completar. */
export interface SalidaPorCompletar {
  tipo: 'descarte' | 'costo';
  /** Del descarte o del costo. */
  id: string;
  titulo: string;
  detalle: string;
  falta: string;
  permiso: string;
  pedido: PedidoDeSalida;
}

function deDescarte(fila: DescartePorCompletar, conceptos: PorCompletar['conceptos']): SalidaPorCompletar {
  const { pideCausa, causaPropuesta, conceptoPropuestoId } = fila;
  return {
    tipo: 'descarte',
    id: fila.descarteId,
    titulo: `línea ${fila.numeroDeLinea} de ${fila.documento}`,
    detalle: `${formatearFecha(fila.fechaEmision)} · ${formatearMonto(fila.monto)} · ${fila.motivo}`,
    falta: pideCausa ? 'Falta decir por qué se descartó' : 'Falta el concepto de gasto',
    permiso: 'activos-fijos.bandeja.descartar',
    pedido: { pideCausa, causaPropuesta, pideConcepto: true, conceptoPropuestoId, conceptos },
  };
}

function deCosto(fila: CostoPorCompletar, conceptos: PorCompletar['conceptos']): SalidaPorCompletar {
  const { conceptoPropuestoId } = fila;
  return {
    tipo: 'costo',
    id: fila.costoId,
    titulo: `costo del bien de control ${fila.codigoDelActivo}`,
    detalle: `${formatearFecha(fila.fecha)} · ${formatearMonto(fila.monto)}`,
    falta: 'Falta el concepto de gasto',
    permiso: 'activos-fijos.costos.crear',
    pedido: { pideCausa: false, causaPropuesta: null, pideConcepto: true, conceptoPropuestoId, conceptos },
  };
}

export const salidasPorCompletar = ({ descartes, costos, conceptos }: PorCompletar): SalidaPorCompletar[] => [
  ...descartes.map((fila) => deDescarte(fila, conceptos)),
  ...costos.map((fila) => deCosto(fila, conceptos)),
];
