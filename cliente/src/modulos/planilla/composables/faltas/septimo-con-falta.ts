import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { TextoDeAviso } from '../planillas/avisos-de-embargos';

/** La variable `planilla.septimo.falta_injustificada`: con «se pierde», una falta sin justificar quita el séptimo. */
export const VARIABLE_DEL_SEPTIMO = 'planilla.septimo.falta_injustificada';

/** Lo que se advierte donde se cambia la configuración, al elegir que se pierda. */
export const RIESGO_DE_PERDER_EL_SEPTIMO =
  'La ley no dice que el séptimo se pierda por una falta. Un inspector o un juez puede ordenar pagar la diferencia y multar. Lo más seguro es el pago proporcional. No aplica a permisos, IGSS, asuetos, vacaciones, lluvia ni destajo.';

export const avisoDeRiesgo = (valor: unknown): string | null =>
  valor === 'se_pierde' ? RIESGO_DE_PERDER_EL_SEPTIMO : null;

/** Lo que se advierte al elegir el motivo de una falta. */
export const avisoDelMotivo = (motivo: string | null | undefined, sePierde: boolean): string | null =>
  sePierde && motivo === 'injustificada'
    ? 'Con «Falta injustificada», quien cobra por día o por hora pierde el séptimo de esa semana. Si tenía permiso, elija ese motivo.'
    : null;

export const TEXTOS_DEL_SEPTIMO: Record<string, TextoDeAviso> = {
  septimo_perdido_por_falta: {
    texto: 'Falta sin justificar: no se paga el séptimo de esa semana.',
    gravedad: 'revisar',
  },
  falta_con_septimo_ya_pagado: {
    texto: 'Se anotó una falta sin justificar de una semana cuyo séptimo ya se pagó: no se le quita lo pagado.',
    gravedad: 'revisar',
  },
};

/** El texto con la fecha de la falta y, para quien ve montos, lo que no se paga. */
export function textoDelSeptimo(
  codigo: string,
  { detalle, monto }: { detalle?: string | null; monto?: string | undefined },
): string | null {
  if (!detalle) return null;
  if (codigo === 'falta_con_septimo_ya_pagado') {
    return `Falta sin justificar del ${formatearFecha(detalle)}: el séptimo de esa semana ya se había pagado y no se le quita.`;
  }
  if (codigo !== 'septimo_perdido_por_falta') return null;
  const menos = monto === undefined ? '' : ` (${formatearMonto(monto)} menos)`;
  return `Falta sin justificar del ${formatearFecha(detalle)}: no se paga el séptimo${menos}.`;
}

/** Lo que se dice junto al nombre de la persona en los avisos de la planilla: «15/12/2026, Q106.67 menos». */
export function notaDelSeptimo(
  codigo: string,
  { detalle, monto }: { detalle?: string | null; monto?: string | undefined },
): string | null {
  if (!detalle || !(codigo in TEXTOS_DEL_SEPTIMO)) return null;
  const menos = monto === undefined ? '' : `, ${formatearMonto(monto)} menos`;
  return `${formatearFecha(detalle)}${menos}`;
}

/** «Ana López (15/12/2026)», con las notas que la persona tenga. */
export const nombreConNotas = ({ nombre, notas }: { nombre: string; notas?: readonly string[] }): string =>
  notas?.length ? `${nombre} (${notas.join('; ')})` : nombre;
