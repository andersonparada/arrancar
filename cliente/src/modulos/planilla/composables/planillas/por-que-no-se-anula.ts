import type { Pago } from '../../servicios/pagos.tipos';
import type { Planilla } from '../../servicios/planillas.api';

/**
 * Lo que hay que hacer antes de anular una planilla con pagos, en orden; vacío si no tiene. Quien no ve los pagos
 * (`null`) se guía por el estado.
 */
export function pasosParaAnularLaPlanilla(planilla: Planilla, pagos: Pago[] | null): string[] {
  const conPagos = planilla.estado === 'aprobada' && (pagos?.some((pago) => pago.estado === 'vigente') ?? false);
  if (planilla.estado !== 'pagada' && !conPagos) return [];
  const vacaciones =
    planilla.tipo === 'vacaciones'
      ? ['Si además quiere anular las vacaciones, hágalo después desde la ficha de cada persona.']
      : [];
  return [
    'Anule sus pagos, en la pestaña «Pagos».',
    'Sin pagos vigentes, anule la planilla con el botón «Anular».',
    ...vacaciones,
  ];
}
