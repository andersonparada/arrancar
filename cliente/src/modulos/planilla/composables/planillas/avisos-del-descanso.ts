import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { TextoDeAviso } from './avisos-de-embargos';

const sinElPagoDelDescanso = (concepto: string): string =>
  `${concepto} todavía no incluye el pago del día de descanso para quien cobra por jornal, tarea o mixto. Revíselo antes de aprobar.`;

/** Los avisos del día de descanso y del asueto; los generales, sin nombrar fecha ni concepto. */
export const TEXTOS_DE_AVISOS_DEL_DESCANSO: Record<string, TextoDeAviso> = {
  sueldo_de_mixto_sin_descanso: { texto: sinElPagoDelDescanso('Un monto fijo'), gravedad: 'revisar' },
  comision_sin_descanso: {
    texto: 'Esta comisión no trae aparte el pago del día de descanso. Consúltelo con su contador antes de aprobar.',
    gravedad: 'revisar',
  },
  septimo_de_grupo_con_otra_semana: {
    texto:
      'Otro grupo de pago, con semanas que empiezan otro día, cubrió días de este período: esta complementaria no los cuenta para el día de descanso. Revise a mano el séptimo de esos días antes de aprobar.',
    gravedad: 'revisar',
  },
  asueto_al_minimo: {
    texto: 'Hay un asueto que se paga con el mínimo de su día, porque el promedio de la semana anterior fue menor.',
    gravedad: 'informativo',
  },
  asueto_bajo_el_minimo: {
    texto: 'Hay un asueto que se paga con menos que el mínimo de su día y no se completó.',
    gravedad: 'revisar',
  },
  asueto_en_suspension: { texto: 'Hay un asueto dentro de una suspensión: no se paga.', gravedad: 'informativo' },
  primer_dia_de_incapacidad: {
    texto: 'Se paga el primer día de la incapacidad, que está a cargo del patrono.',
    gravedad: 'informativo',
  },
  primer_dia_sin_calcular: {
    texto:
      'No hay con qué calcular el primer día de la incapacidad: anótelo como un monto en las novedades antes de aprobar.',
    gravedad: 'revisar',
  },
  primer_dia_en_descanso: {
    texto:
      'El primer día de la incapacidad cayó en descanso: no se paga aparte del séptimo. Si esa semana no ganó séptimo, anótelo como un monto.',
    gravedad: 'revisar',
  },
};

const CON_FECHA: Record<string, (fecha: string) => string> = {
  asueto_al_minimo: (fecha) =>
    `Asueto del ${fecha}: se paga el mínimo de ese día, porque el promedio de la semana anterior fue menor.`,
  asueto_bajo_el_minimo: (fecha) =>
    `Asueto del ${fecha}: el promedio de la semana anterior es menor que el mínimo de ese día y no se completó.`,
  asueto_en_suspension: (fecha) => `Asueto del ${fecha} dentro de una suspensión: no se paga.`,
  primer_dia_de_incapacidad: (fecha) => `Primer día de incapacidad, ${fecha}: se paga y está a cargo del patrono.`,
  primer_dia_sin_calcular: (fecha) =>
    `Primer día de incapacidad, ${fecha}: no hay con qué calcularlo. Anótelo como un monto en las novedades antes de aprobar.`,
  primer_dia_en_descanso: (fecha) =>
    `Primer día de incapacidad, ${fecha}: cayó en descanso y no se paga aparte del séptimo. Si esa semana no ganó séptimo, anótelo como un monto.`,
};

/** El texto con lo que el aviso trae en `detalle`: la fecha del asueto o el nombre del concepto. */
export function textoDelDescanso(codigo: string, { detalle }: { detalle?: string | null }): string | null {
  if (!detalle) return null;
  if (codigo === 'sueldo_de_mixto_sin_descanso') return sinElPagoDelDescanso(`«${detalle}»`);
  return CON_FECHA[codigo]?.(formatearFecha(detalle)) ?? null;
}
