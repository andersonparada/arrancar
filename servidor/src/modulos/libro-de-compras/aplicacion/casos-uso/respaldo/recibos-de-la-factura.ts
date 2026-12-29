import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { diferenciaDeRedondeo, exigirRecibible, recibosEnOrden } from '../../../dominio/respaldo-de-recibo.js';
import type { RepositorioDeDocumentosGuardados } from '../../puertos/puertos-de-baja-de-documentos.js';
import type { RecibosDeLaFactura } from './solicitud-de-la-factura.js';

/** El tope de líneas de un documento, como al registrarlo. */
const MAXIMO_DE_LINEAS = 200;

async function reciboRecibible(
  guardados: RepositorioDeDocumentosGuardados,
  reciboId: string,
): Promise<DocumentoDeCompra> {
  const guardado = await guardados.buscar(reciboId, true);
  if (!guardado) throw new RecursoNoEncontrado('El recibo');
  const { documento, estado, respaldo } = guardado;
  exigirRecibible({ documento, estado, facturaQueLoRespalda: respaldo.factura?.etiqueta ?? null });
  return documento;
}

/**
 * Los recibos de la factura, bloqueados (en orden de su id, para que dos personas no se traben) y revisados uno por uno:
 * todos o ninguno.
 * @throws RecursoNoEncontrado, ReciboNoRespaldable, ReciboYaTieneFactura, RecibosNoJuntables, TotalDistintoDelRecibo.
 */
export async function recibosDeLaFactura(
  guardados: RepositorioDeDocumentosGuardados,
  { reciboIds, total }: { reciboIds: readonly string[]; total: string },
): Promise<RecibosDeLaFactura> {
  const leidos: DocumentoDeCompra[] = [];
  for (const reciboId of [...new Set(reciboIds)].sort()) leidos.push(await reciboRecibible(guardados, reciboId));
  const recibos = recibosEnOrden(leidos, MAXIMO_DE_LINEAS);
  const totales = recibos.map((recibo) => recibo.totales.total);
  return { recibos, diferenciaCentavos: diferenciaDeRedondeo(totales, aCentavos(total)) };
}
