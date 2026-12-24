import {
  elegirDevolucion,
  exigirFechaDeDevolucion,
  revisarDevolucionAlPagar,
} from '../../../dominio/embargos/devolucion.js';
import { DevolucionSinCheque } from '../../../dominio/embargos/errores-de-embargo.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { ConsultasDeDevoluciones } from '../../puertos/puertos-de-embargos.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';

interface Entrega {
  antes: DescuentoDto;
  montoCentavos: number;
  usuarioId: string;
  forma: string | undefined;
  /** La del registro o la del pago. */
  fecha: string;
}

function exigirSinCheque(forma: string | undefined): void {
  if (forma === 'cheque') throw new DevolucionSinCheque();
}

/**
 * Con qué autorización sale un reintegro nuevo: en un embargo, una devolución autorizada por otra persona; en lo demás,
 * ninguna (`null`).
 * @throws DevolucionSinCheque, DevolucionConFechaAnterior y lo de `elegirDevolucion`.
 */
export async function autorizacionDelReintegro(
  devoluciones: ConsultasDeDevoluciones,
  { antes, montoCentavos, usuarioId, forma, fecha }: Entrega,
): Promise<string | null> {
  if (!esEmbargo(antes.clase)) return null;
  exigirSinCheque(forma);
  const autorizadas = await devoluciones.autorizadas(antes.id);
  const devolvibleCentavos = await devoluciones.devolvible(antes.id);
  const { id } = elegirDevolucion(autorizadas, { montoCentavos, usuarioId, devolvibleCentavos });
  const reintegro = { autorizacionId: id, descuentoId: antes.id, montoCentavos };
  exigirFechaDeDevolucion(fecha, await devoluciones.fechaMinima(reintegro));
  return id;
}

/**
 * Al pagar el reintegro que esperaba se mide otra vez (§43.7).
 * @throws DevolucionSinCheque, DevolucionConFechaAnterior y lo de `revisarDevolucionAlPagar`.
 */
export async function revisarElPagoDeLaDevolucion(
  devoluciones: ConsultasDeDevoluciones,
  {
    antes,
    montoCentavos,
    usuarioId,
    forma,
    fecha,
    reintegro,
  }: Entrega & { reintegro: { id: string; autorizacionId: string | null } },
): Promise<void> {
  exigirSinCheque(forma);
  const autorizada = reintegro.autorizacionId ? await devoluciones.autorizada(reintegro.autorizacionId) : null;
  const devolvibleCentavos = await devoluciones.devolvible(antes.id, reintegro.id);
  revisarDevolucionAlPagar(autorizada, { montoCentavos, usuarioId, devolvibleCentavos });
  const pedido = { autorizacionId: autorizada!.id, descuentoId: antes.id, montoCentavos, sinReintegroId: reintegro.id };
  exigirFechaDeDevolucion(fecha, await devoluciones.fechaMinima(pedido));
}
