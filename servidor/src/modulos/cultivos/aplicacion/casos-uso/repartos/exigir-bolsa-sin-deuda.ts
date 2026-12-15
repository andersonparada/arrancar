import { BolsaSinSaldo } from '../../../dominio/errores-de-repartos.js';
import { primerDiaDelMes } from '../../../dominio/reglas-de-reparto.js';
import type { BolsaDeLaLocalidad } from '../../puertos/repartos.js';

/**
 * Lo que entró a la bolsa (una asignación o un cargo por depreciación) y ya se repartió no se anula sin anular primero
 * el reparto. Toma el candado de la bolsa y revisa que no haya repartos desde el mes de la fecha ni saldo negativo.
 * @throws BolsaSinSaldo si ya se repartió.
 */
export async function exigirBolsaSinDeuda(
  bolsa: BolsaDeLaLocalidad,
  destino: { localidadId: string; fecha: string },
): Promise<void> {
  const { localidadId, fecha } = destino;
  await bolsa.bloquear(localidadId);
  if (
    (await bolsa.hayRepartosDesde(localidadId, primerDiaDelMes(fecha))) ||
    (await bolsa.saldoCentavos(localidadId, null)) < 0
  )
    throw new BolsaSinSaldo('Lo cargado a la bolsa ya se repartió: anule primero el reparto.');
}
