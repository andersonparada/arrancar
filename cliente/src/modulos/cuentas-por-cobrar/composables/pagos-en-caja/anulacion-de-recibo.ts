/** Qué se le ofrece a quien mira un recibo para anularlo, a partir de lo que dice el servidor. Sin Vue. */
import type { DatosParaAnularRecibo } from '../../servicios/tipos-de-pagos-en-caja';

const IMPEDIMENTOS: Record<NonNullable<DatosParaAnularRecibo['impedimento']>, string> = {
  de_una_venta: 'Este recibo nació de una venta: para anularlo, anule la venta.',
  ya_anulado: 'Este recibo ya está anulado.',
  cheque_rechazado: 'El cheque de este recibo fue rechazado: por eso ya no está vigente y no se anula.',
  sin_caja: 'Los cobros registrados fuera de la caja todavía no se anulan desde aquí.',
};

/** Por qué no se puede anular desde aquí; `null` si se puede. */
export function razonParaNoAnular(datos: DatosParaAnularRecibo, puedeTurnoCerrado: boolean): string | null {
  if (datos.impedimento) return IMPEDIMENTOS[datos.impedimento];
  if (!datos.turnoCerrado) return null;
  if (!puedeTurnoCerrado) return 'El turno de este pago ya se cerró: lo anula quien tenga ese permiso especial.';
  return datos.turnoAbiertoId
    ? null
    : 'El turno de este pago ya se cerró: abra un turno en la misma caja para devolver el dinero.';
}

/** Qué va a pasar, en frases. */
export function efectoDeAnular(
  datos: Pick<DatosParaAnularRecibo, 'turnoCerrado'>,
  { recibos, monto }: { recibos: number; monto: string },
): string {
  const cuantos = recibos > 1 ? `los ${recibos} recibos del pago` : 'el recibo';
  const dinero = datos.turnoCerrado
    ? `Los ${monto} salen como devolución del turno abierto; el cierre anterior no cambia.`
    : `Los ${monto} dejan de contar en el turno.`;
  return `Se anulan ${cuantos} y la deuda vuelve. ${dinero} Conservan su número y no se puede deshacer.`;
}
