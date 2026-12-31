import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RebajaRechazadaVueltaACobrar } from '../../../dominio/eventos-de-nota-rechazada.js';
import { RebajaSinAbonoEnLaCartera } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import { DESTINO_PROPIO } from '../avisos/destino-propio.js';
import type { DependenciasDeNotasRechazadas } from './dependencias.js';

/**
 * El documento del Libro al que quedó ligado el abono: el de la primera nota de la cadena, no el de las que la
 * reemplazaron, que no volvieron a rebajar la cartera.
 * @throws RebajaSinAbonoEnLaCartera
 */
async function documentoDelAbono(
  { notas, documentos }: DependenciasDeNotasRechazadas,
  { origenId }: NotaRechazadaGuardada,
): Promise<string> {
  const abonoId = (await notas.porId(origenId))?.documentoId;
  const abono = abonoId ? await documentos.buscarPorId(abonoId, true) : null;
  if (abono?.estado !== 'vigente' || !abono.documentoId) throw new RebajaSinAbonoEnLaCartera();
  return abono.documentoId;
}

/** Quita el abono de la rebaja: el cliente vuelve a deber y lo que estaba por regularizar se cancela contra él. */
export async function volverACobrar(
  dependencias: DependenciasDeNotasRechazadas,
  operador: Operador,
  { nota, motivo }: { nota: NotaRechazadaGuardada; motivo: string },
): Promise<void> {
  const { lecturas, carteraPorAnular, publicadorDeEventos, reloj } = dependencias;
  const { clienteId, totalCentavos } = await lecturas.enElLibro(nota.documentoDeLibroId);
  const documentoId = await documentoDelAbono(dependencias, nota);
  await carteraPorAnular.ejecutar(operador, { documentoId, destino: DESTINO_PROPIO, motivo });
  await publicadorDeEventos.publicar([
    new RebajaRechazadaVueltaACobrar({
      ...{ empresaId: operador.empresaId, notaRechazadaId: nota.id, clienteId, totalCentavos },
      fecha: await reloj.hoy(operador),
    }),
  ]);
}
