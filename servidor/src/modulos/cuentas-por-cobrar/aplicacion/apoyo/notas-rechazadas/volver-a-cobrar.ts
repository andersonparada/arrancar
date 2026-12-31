import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RebajaRechazadaVueltaACobrar } from '../../../dominio/eventos-de-nota-rechazada.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import { DESTINO_PROPIO } from '../avisos/destino-propio.js';
import type { DependenciasDeNotasRechazadas } from './dependencias.js';

/** Quita el abono de la rebaja: el cliente vuelve a deber y lo que estaba por regularizar se cancela contra él. */
export async function volverACobrar(
  { lecturas, carteraPorAnular, publicadorDeEventos, reloj }: DependenciasDeNotasRechazadas,
  operador: Operador,
  { nota, motivo }: { nota: NotaRechazadaGuardada; motivo: string },
): Promise<void> {
  const { clienteId, totalCentavos } = await lecturas.enElLibro(nota.documentoDeLibroId);
  const documentoId = nota.documentoDeLibroId;
  await carteraPorAnular.ejecutar(operador, { documentoId, destino: DESTINO_PROPIO, motivo });
  await publicadorDeEventos.publicar([
    new RebajaRechazadaVueltaACobrar({
      ...{ empresaId: operador.empresaId, notaRechazadaId: nota.id, clienteId, totalCentavos },
      fecha: await reloj.hoy(operador),
    }),
  ]);
}
