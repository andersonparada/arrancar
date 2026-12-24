import { elegirDevolucion, revisarDevolucionAlPagar } from '../../../dominio/embargos/devolucion.js';
import { DevolucionSinCheque } from '../../../dominio/embargos/errores-de-embargo.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { ConsultasDeDevoluciones } from '../../puertos/puertos-de-embargos.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';

interface Entrega {
  antes: DescuentoDto;
  montoCentavos: number;
  usuarioId: string;
  forma: string | undefined;
}

function exigirSinCheque(forma: string | undefined): void {
  if (forma === 'cheque') throw new DevolucionSinCheque();
}

/**
 * Con qué autorización sale un reintegro nuevo: en un embargo, una devolución autorizada por otra persona; en lo demás,
 * ninguna (`null`).
 * @throws DevolucionSinCheque y lo de `elegirDevolucion`.
 */
export async function autorizacionDelReintegro(
  devoluciones: ConsultasDeDevoluciones,
  { antes, montoCentavos, usuarioId, forma }: Entrega,
): Promise<string | null> {
  if (!esEmbargo(antes.clase)) return null;
  exigirSinCheque(forma);
  const autorizadas = await devoluciones.autorizadas(antes.id);
  const devolvibleCentavos = await devoluciones.devolvible(antes.id);
  return elegirDevolucion(autorizadas, { montoCentavos, usuarioId, devolvibleCentavos }).id;
}

/**
 * Al pagar el reintegro que esperaba se mide otra vez (§43.7).
 * @throws DevolucionSinCheque y lo de `revisarDevolucionAlPagar`.
 */
export async function revisarElPagoDeLaDevolucion(
  devoluciones: ConsultasDeDevoluciones,
  {
    antes,
    montoCentavos,
    usuarioId,
    forma,
    reintegro,
  }: Entrega & { reintegro: { id: string; autorizacionId: string | null } },
): Promise<void> {
  exigirSinCheque(forma);
  const autorizada = reintegro.autorizacionId ? await devoluciones.autorizada(reintegro.autorizacionId) : null;
  const devolvibleCentavos = await devoluciones.devolvible(antes.id, reintegro.id);
  revisarDevolucionAlPagar(autorizada, { montoCentavos, usuarioId, devolvibleCentavos });
}
