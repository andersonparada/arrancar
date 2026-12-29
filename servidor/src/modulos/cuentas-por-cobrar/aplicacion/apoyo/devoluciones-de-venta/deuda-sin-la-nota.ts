import type { BajasDeLaDeuda } from '../../../dominio/venta-por-devolver.js';

export interface NotaRegistrada {
  totalCentavos: number;
  /** Lo que el abono de la nota ya bajó de la deuda de la venta. */
  aplicadoCentavos: number;
}

/**
 * Lo que se debe y cómo bajó, como si la nota de esta misma devolución todavía no existiera: ya quedó anotada como rebaja
 * ajena (sin dinero) y es justo lo que se está devolviendo. La usan quien ofrece el máximo y quien lo exige.
 */
export function deudaSinLaNota(saldoCentavos: number, bajas: BajasDeLaDeuda, nota?: NotaRegistrada | null) {
  const saldo = saldoCentavos + (nota?.aplicadoCentavos ?? 0);
  const sinDinero = Math.max(bajas.rebajadoSinDineroCentavos - (nota?.totalCentavos ?? 0), 0);
  return { saldoCentavos: saldo, bajas: { ...bajas, rebajadoSinDineroCentavos: sinDinero } };
}
