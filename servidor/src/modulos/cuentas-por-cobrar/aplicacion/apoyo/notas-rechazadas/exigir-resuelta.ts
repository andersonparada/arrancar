import { RebajaRechazadaSinResolver, rebajaSinResolver } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { NotasRechazadas } from '../../puertos/puertos-de-notas-rechazadas.js';
import { hechosDe } from './hechos.js';

/**
 * Anular la venta dejaría «por regularizar» una rebaja que ya no se podría cobrar ni documentar.
 * @throws RebajaRechazadaSinResolver
 */
export async function exigirSinRebajaRechazadaPendiente(rechazadas: NotasRechazadas, ventaId: string): Promise<void> {
  const notas = await rechazadas.deLaVenta(ventaId);
  if (!notas.some((nota) => rebajaSinResolver(hechosDe(nota)))) return;
  throw new RebajaRechazadaSinResolver('emita otra nota o elija volver a cobrar antes de anular la venta.');
}
