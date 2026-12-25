/** La plantación que ya producía al empezar: qué se le pide y qué falta. Sin Vue. */

import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ActivoLigable } from '../../servicios/carga-inicial.api';

export interface EdicionDeLigadura {
  abierta: boolean;
  activoId: string | null;
  fecha: string;
}

export const EDICION_DE_LIGADURA_CERRADA: EdicionDeLigadura = { abierta: false, activoId: null, fecha: '' };

/** Los activos libres, por nombre y con su código. */
export const opcionesDeActivos = (activos: readonly ActivoLigable[]) =>
  [...activos]
    .sort((uno, otro) => uno.descripcion.localeCompare(otro.descripcion, 'es'))
    .map(({ id, codigo, descripcion }) => ({ valor: id, texto: `${descripcion} (${codigo})` }));

/** Lo que falta antes de ligar, dicho como se corrige; `null` si se puede. */
export function faltaParaLigar(
  { activoId, fecha }: EdicionDeLigadura,
  { fechaDeInicio, fechaDeSiembra }: { fechaDeInicio: string | null; fechaDeSiembra: string },
): string | null {
  if (!activoId) return 'Elija el activo fijo que corresponde a esta plantación.';
  if (!fecha) return 'Diga desde cuándo produce.';
  if (fecha < fechaDeSiembra) return `No puede producir antes de la siembra (${formatearFecha(fechaDeSiembra)}).`;
  if (fechaDeInicio !== null && fecha >= fechaDeInicio)
    return `Debe ser antes del ${formatearFecha(fechaDeInicio)}, el día en que la empresa empezó.`;
  return null;
}
