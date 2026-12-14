import type { PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { PagoFueraDeAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import type { ConsultasDePagos } from '../../puertos/puertos-de-pagos.js';

/**
 * Los pagos que el usuario ve completos: todos los recibos del pago están a su alcance (localidad y grupo). La base
 * cuenta los recibos sin limitar por alcance; si hay más que los que el usuario lee, el pago mezcla recibos ajenos.
 */
export async function pagosVistosCompletos(
  consultas: Pick<ConsultasDePagos, 'recibosDeLosPagos'>,
  pagos: readonly PagoDePlanilla[],
): Promise<Set<string>> {
  const totales = await consultas.recibosDeLosPagos(pagos.map(({ id }) => id));
  const completos = pagos.filter(({ id, recibos }) => (totales.get(id) ?? 0) === recibos.length);
  return new Set(completos.map(({ id }) => id));
}

/** Anular, generar el archivo de la banca y ver montos de un pago exigen ver todos sus recibos. @throws PagoFueraDeAlcance */
export async function exigirAlcanceCompletoDelPago(
  consultas: Pick<ConsultasDePagos, 'recibosDeLosPagos'>,
  pago: PagoDePlanilla,
): Promise<void> {
  if (!(await pagosVistosCompletos(consultas, [pago])).has(pago.id)) throw new PagoFueraDeAlcance();
}

/**
 * Los retiros cuyos pagos el usuario ve completos. Lo repartido, lo disponible y el sobrante o faltante suman pagos
 * enteros: si alguno incluye recibos ajenos, esas cifras revelarían el neto de otra localidad o grupo.
 */
export async function retirosVistosCompletos(
  consultas: Pick<ConsultasDePagos, 'listar' | 'recibosDeLosPagos'>,
  retiroIds: readonly string[],
): Promise<Set<string>> {
  const completos = new Set<string>();
  for (const retiroId of retiroIds) {
    const pagos = await consultas.listar({ retiroId });
    const vistos = await pagosVistosCompletos(consultas, pagos);
    if (vistos.size === pagos.length) completos.add(retiroId);
  }
  return completos;
}
