/** El depósito del efectivo cobrado en ventas sin cliente, que no dejan recibo: la aplicación dice cuánto hay. */
import { aCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from './cliente.js';

const RUTA = '/api/cuentas-por-cobrar/depositos-de-efectivo';

export interface Deposito {
  cuentaBancariaId: string;
  fecha: string;
}

export async function depositarElEfectivo(
  cliente: ClienteDeDemo,
  { cuentaBancariaId, fecha }: Deposito,
): Promise<void> {
  const { montoSinRecibo } = await cliente.get<{ montoSinRecibo: string }>(`${RUTA}/tope?fecha=${fecha}`);
  if (aCentavos(montoSinRecibo) <= 0) return;
  await cliente.post(RUTA, {
    cuentaBancariaId,
    fecha,
    montoSinRecibo,
    montoDepositado: montoSinRecibo,
    referencia: `Boleta del ${fecha}`,
  });
}
