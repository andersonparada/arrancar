import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  elegirDevolucion,
  exigirDevolvible,
  exigirFechaDeDevolucion,
  revisarDevolucionAlPagar,
  type DevolucionAutorizada,
} from '../../../dominio/embargos/devolucion.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import { exigirQueSigaDeMas } from '../embargos/medir-lo-de-mas.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';

interface Entrega {
  antes: DescuentoDto;
  montoCentavos: number;
  /** La del registro o la del pago. */
  fecha: string;
}

/** Con lo autorizado todavía devolvible: lo de más se mide otra vez antes de entregarlo (§43.7). */
async function exigirQueSigaDevolvible(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  datos: { autorizada: DevolucionAutorizada; montoCentavos: number; sinReintegroId?: string },
): Promise<void> {
  const { autorizada, montoCentavos, sinReintegroId } = datos;
  const { devoluciones, autorizaciones, loRetenido, politicasDeRetenciones } = dependencias;
  if (autorizada.tipo === 'devolver_de_mas') {
    const medir = { retenciones: loRetenido, politicas: politicasDeRetenciones, devoluciones };
    await exigirQueSigaDeMas(medir, operador, (await autorizaciones.obtener(autorizada.id))!);
  }
  exigirDevolvible(montoCentavos, await devoluciones.devolvibleDe(autorizada.id, sinReintegroId));
}

/**
 * Con qué autorización sale un reintegro nuevo: en un embargo, una devolución autorizada por otra persona; en lo demás,
 * ninguna (`null`).
 * @throws DevolucionConFechaAnterior, AutorizacionDesactualizada y lo de `elegirDevolucion`.
 */
export async function autorizacionDelReintegro(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  { antes, montoCentavos, fecha }: Entrega,
): Promise<string | null> {
  if (!esEmbargo(antes.clase)) return null;
  const { devoluciones } = dependencias;
  const autorizadas = await devoluciones.autorizadas(antes.id);
  const autorizada = elegirDevolucion(autorizadas, { montoCentavos, usuarioId: operador.usuarioId });
  await exigirQueSigaDevolvible(dependencias, operador, { autorizada, montoCentavos });
  exigirFechaDeDevolucion(fecha, await devoluciones.fechaMinima(autorizada.id));
  return autorizada.id;
}

/**
 * Al pagar el reintegro que esperaba se mide otra vez (§43.7).
 * @throws DevolucionConFechaAnterior, AutorizacionDesactualizada y lo de `revisarDevolucionAlPagar`.
 */
export async function revisarElPagoDeLaDevolucion(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  { montoCentavos, fecha, reintegro }: Entrega & { reintegro: { id: string; autorizacionId: string | null } },
): Promise<void> {
  const { devoluciones } = dependencias;
  const vista = reintegro.autorizacionId ? await devoluciones.autorizada(reintegro.autorizacionId) : null;
  const autorizada = revisarDevolucionAlPagar(vista, operador.usuarioId);
  await exigirQueSigaDevolvible(dependencias, operador, { autorizada, montoCentavos, sinReintegroId: reintegro.id });
  exigirFechaDeDevolucion(fecha, await devoluciones.fechaMinima(autorizada.id));
}
