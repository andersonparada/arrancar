import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDelRetiroEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';

/**
 * Lo que llevan en común los eventos de un retiro; `fecha` es la de la operación (apertura, liquidación o anulación). La
 * cuenta del retiro y la del depósito salen de sus movimientos en Bancos (A1, A2); el custodio con tercero solo viaja
 * cuando se le cobra el faltante (A3).
 */
export async function datosDelEventoDeRetiro(
  { bancos }: { bancos: Pick<OrdenesABancos, 'cuentaDelMovimiento'> },
  datos: { operador: Operador; retiro: RetiroDePlanilla; fecha: string; custodioTerceroId?: string | null },
): Promise<DatosDelRetiroEnElEvento> {
  const { operador, retiro, fecha } = datos;
  const deposito = retiro.movimientoDeDepositoId;
  return {
    empresaId: operador.empresaId,
    retiroId: retiro.id,
    numero: retiro.numero,
    anio: retiro.anio,
    fecha,
    movimientoId: retiro.movimientoId,
    cuentaBancariaId: (await bancos.cuentaDelMovimiento(retiro.movimientoId)) ?? '',
    montoCentavos: retiro.montoCentavos,
    sobranteCentavos: retiro.sobranteCentavos,
    faltanteCentavos: retiro.faltanteCentavos,
    destinoDelFaltante: retiro.destinoDelFaltante,
    movimientoDeDepositoId: deposito,
    cuentaDeDepositoId: deposito === null ? null : await bancos.cuentaDelMovimiento(deposito),
    custodioTerceroId: datos.custodioTerceroId ?? null,
  };
}
