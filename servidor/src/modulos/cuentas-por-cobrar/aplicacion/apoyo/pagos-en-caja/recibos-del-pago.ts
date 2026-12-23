import type { ReciboDeCobroDto } from '../../dto/cobro.dto.js';
import type { ConsultasDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { ReciboDeUnPago } from '../../puertos/puertos-de-pagos-en-caja.js';
import { reciboDelCobro } from '../cobros/detalle-del-cobro.js';

/** Los recibos imprimibles, uno tras otro (la transacción tiene una sola conexión). */
export async function recibosDe(
  lecturas: ConsultasDeCobros,
  recibos: readonly Pick<ReciboDeUnPago, 'cobroId'>[],
): Promise<ReciboDeCobroDto[]> {
  const dtos: ReciboDeCobroDto[] = [];
  for (const { cobroId } of recibos) dtos.push(await reciboDelCobro(lecturas, cobroId));
  return dtos;
}
