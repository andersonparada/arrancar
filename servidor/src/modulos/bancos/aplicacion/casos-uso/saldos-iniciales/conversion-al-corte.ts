import { MONEDA_BASE } from '../../../../core/monedas/dominio/moneda.js';
import { copiarConversion, type ConversionDeMovimiento } from '../../../dominio/conversion-de-movimiento.js';
import { PosfechadoEnMonedaExtranjera } from '../../../dominio/errores-de-moneda.js';
import type { ConversionDeMoneda } from '../../conversion-de-moneda.js';

/** Lo que hace falta para pasar a quetzales un monto de la apertura de una cuenta. */
export interface MontoAlCorte {
  cuentaBancariaId: string;
  corte: string;
  monto: string;
  confirmarTipoAnterior?: boolean;
  /** El cheque posfechado no se admite en moneda extranjera (PU-11). */
  posfechado?: boolean;
}

/**
 * El saldo inicial y todas sus partidas de una cuenta en moneda extranjera van al tipo de la fecha de corte (§7.2 punto 3,
 * V-7): el estado de cuenta, los cheques y los depósitos en tránsito se valúan juntos al corte.
 * @throws PosfechadoEnMonedaExtranjera, TipoDeCambioNoDisponible o TipoAnteriorSinConfirmar.
 */
export async function convertirAlCorte(
  conversion: ConversionDeMoneda,
  { cuentaBancariaId, corte, monto, confirmarTipoAnterior, posfechado }: MontoAlCorte,
): Promise<ConversionDeMovimiento> {
  const resuelta = await conversion.delMovimiento({ cuentaBancariaId, fecha: corte, monto, confirmarTipoAnterior });
  if (posfechado && resuelta.moneda !== MONEDA_BASE) throw new PosfechadoEnMonedaExtranjera(resuelta.moneda);
  return copiarConversion(resuelta);
}
