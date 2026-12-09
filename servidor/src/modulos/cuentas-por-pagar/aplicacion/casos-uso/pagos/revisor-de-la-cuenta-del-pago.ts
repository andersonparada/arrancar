import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirCuentaQueNoEsTarjeta,
  exigirTarjeta,
  type TipoDeCuentaDelPago,
} from '../../../dominio/pago-con-tarjeta.js';
import type { PagosEnBancos } from '../../puertos/puertos-de-pagos.js';
import type { PeticionDePago } from './peticion-de-pago.js';

/**
 * Revisa de qué tipo es la cuenta del pago: la nota de débito de siempre rechaza una tarjeta de crédito (tiene su forma) y
 * la forma `tarjeta` rechaza cualquier otra cuenta. Solo pregunta a Bancos cuando el pago lleva una cuenta.
 */
export class RevisorDeLaCuentaDelPago {
  constructor(private readonly bancos: Pick<PagosEnBancos, 'medios'>) {}

  /** @throws UseLaFormaTarjeta, CuentaDelPagoNoEsTarjeta */
  async exigir(operador: Operador, { pedido, fecha }: { pedido: PeticionDePago; fecha: string }): Promise<void> {
    if (pedido.forma !== 'nota_de_debito' && pedido.forma !== 'tarjeta') return;
    const tipo = await this.tipoDe(operador, { cuentaBancariaId: pedido.cuentaBancariaId, fecha });
    if (pedido.forma === 'tarjeta') exigirTarjeta(tipo);
    else exigirCuentaQueNoEsTarjeta(tipo);
  }

  /** El tipo de la cuenta según Bancos; `null` si no la ofrece (inactiva o ajena): Bancos la rechazará al registrar. */
  private async tipoDe(
    operador: Operador,
    { cuentaBancariaId, fecha }: { cuentaBancariaId: string; fecha: string },
  ): Promise<TipoDeCuentaDelPago | null> {
    const { cuentas } = await this.bancos.medios(operador, fecha, { conTarjetas: true });
    return cuentas.find((cuenta) => cuenta.cuentaBancariaId === cuentaBancariaId)?.tipo ?? null;
  }
}
