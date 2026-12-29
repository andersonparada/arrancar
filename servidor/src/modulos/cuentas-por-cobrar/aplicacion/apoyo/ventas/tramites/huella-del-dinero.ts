import { createHash } from 'node:crypto';
import type { Anulacion, RevisionDeLaAnulacion } from '../anulacion/ejecucion-de-la-anulacion.js';

/** El turno, los pagos y las salidas que había al autorizar: si cambian, hay que autorizar otra vez (§8.4-3). */
export function huellaDelDinero({ dinero }: Anulacion, { sinCaja }: RevisionDeLaAnulacion): string {
  const datos = {
    turno: dinero.turno?.id.valor ?? null,
    pagos: dinero.pagos.map(({ id, medioId, montoCentavos }) => [id, medioId, montoCentavos]),
    salidas: dinero.salidas.map(({ medioId, montoCentavos }) => [medioId, montoCentavos]),
    sinCaja: sinCaja?.hash ?? null,
  };
  return createHash('sha256').update(JSON.stringify(datos)).digest('hex');
}
