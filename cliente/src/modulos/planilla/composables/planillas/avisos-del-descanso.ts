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
};

const CON_FECHA: Record<string, (fecha: string) => string> = {
  asueto_al_minimo: (fecha) =>
    `Asueto del ${fecha}: se paga el mínimo de ese día, porque el promedio de la semana anterior fue menor.`,
  asueto_bajo_el_minimo: (fecha) =>
    `Asueto del ${fecha}: el promedio de la semana anterior es menor que el mínimo de ese día y no se completó.`,
};

/** El texto con lo que el aviso trae en `detalle`: la fecha del asueto o el nombre del concepto. */
export function textoDelDescanso(codigo: string, { detalle }: { detalle?: string | null }): string | null {
  if (!detalle) return null;
  if (codigo === 'sueldo_de_mixto_sin_descanso') return sinElPagoDelDescanso(`«${detalle}»`);
  return CON_FECHA[codigo]?.(formatearFecha(detalle)) ?? null;
}
