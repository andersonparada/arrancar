const SEPARADOR = ' | ';
const MAXIMO_DEL_MOTIVO = 300;
const INICIO_DEL_MOTIVO_DE_UNA_NOTA = 'Ajuste por la nota de crédito';
const MOTIVO_DE_LAS_VIGENTES = 'Ajuste por las notas de crédito vigentes';

/** Lo que dice el motivo de un ajuste hecho a mano: el motivo mismo, o lo que va tras el de las notas que lo antecede. */
function motivoManualDe(motivo: string | null): string | null {
  if (motivo === null) return null;
  const deNotas = motivo.startsWith(INICIO_DEL_MOTIVO_DE_UNA_NOTA) || motivo === MOTIVO_DE_LAS_VIGENTES;
  if (!deNotas) return motivo;
  const desde = motivo.indexOf(SEPARADOR);
  return desde < 0 ? null : motivo.slice(desde + SEPARADOR.length);
}

/**
 * El motivo de una retención mientras tiene notas de crédito vigentes: el de las notas y, detrás, el del ajuste a mano
 * si lo había, para no perderlo (el monto propuesto por el sistema queda fijo y la diferencia se justifica con el motivo).
 */
export function motivoConNotas(deLasNotas: string, motivoAnterior: string | null): string {
  const manual = motivoManualDe(motivoAnterior);
  return (manual ? `${deLasNotas}${SEPARADOR}${manual}` : deLasNotas).slice(0, MAXIMO_DEL_MOTIVO);
}

/**
 * El motivo cuando ya no quedan notas vigentes: el del ajuste a mano que había antes; sin él, ninguno si el monto es el
 * propuesto, o un motivo genérico si no lo es (la regla de la tabla exige uno).
 */
export function motivoSinNotas(
  retencion: { monto: number; montoPropuesto: number; motivoDelAjuste: string | null },
  montoNuevo: number,
): string | null {
  const manual = motivoManualDe(retencion.motivoDelAjuste);
  if (manual) return manual;
  return montoNuevo === retencion.montoPropuesto ? null : 'Ajuste hecho a mano antes de las notas de crédito';
}
