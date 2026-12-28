import type { Planilla } from '../../servicios/planillas.api';

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** Lo que se le dice a quien abre la ficha: el siguiente paso según el estado y el tipo de la planilla; `null` si no hay nada que decir. */
export function sugerenciaDeLaPlanilla(
  planilla: Pick<Planilla, 'estado' | 'tipo'> | null,
  porRevisar: number,
  puedeAprobar: boolean,
): string | null {
  if (!planilla) return null;
  if (planilla.tipo === 'vacaciones') return sugerenciaDeVacaciones(planilla.estado, porRevisar, puedeAprobar);
  const esFiniquito = planilla.tipo === 'finiquito';
  if (planilla.estado === 'borrador') {
    return esFiniquito
      ? 'Calcule la planilla para armar un recibo por cada relación terminada en el rango. Si hace falta, capture antes novedades de monto (los días y las horas van en la ordinaria).'
      : 'Capture las novedades del período y luego calcule la planilla.';
  }
  if (planilla.estado !== 'calculada') return null;
  if (porRevisar) {
    return `Hay ${plural(porRevisar, 'recibo', 'recibos')} con avisos por revisar antes de aprobar.`;
  }
  return revisionPendiente(esFiniquito, puedeAprobar);
}

/** Calculada y sin avisos: quien no puede aprobar no recibe la orden de hacerlo. */
function revisionPendiente(esFiniquito: boolean, puedeAprobar: boolean): string {
  const queRevisar = esFiniquito ? 'Revise el cómputo de cada prestación y los recibos' : 'Revise los recibos';
  if (!puedeAprobar) return `${queRevisar}. Falta que la apruebe otra persona.`;
  return esFiniquito
    ? `${queRevisar}, y apruebe la planilla. Después imprima las constancias para la firma.`
    : `${queRevisar} y apruebe la planilla.`;
}

function sugerenciaDeVacaciones(estado: Planilla['estado'], porRevisar: number, puedeAprobar: boolean): string | null {
  if (estado === 'borrador') return 'Calcule la planilla: sale un recibo por cada persona que sale de vacaciones.';
  if (estado !== 'calculada') return null;
  if (porRevisar) return `Hay ${plural(porRevisar, 'recibo', 'recibos')} con avisos por revisar antes de aprobar.`;
  if (!puedeAprobar) return 'Revise los recibos. Falta que la apruebe otra persona.';
  return 'Revise los recibos y apruebe la planilla. Después páguela e imprima las constancias para la firma.';
}
