import { AsistentesSinCondicion, RepartoCambiado } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import type { CondicionDelReparto } from '../../puertos/puertos-de-reparto.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';

/**
 * La condición de cada persona ese día. @throws AsistentesSinCondicion con los nombres de quienes no la tienen (o no se
 * ven).
 */
export async function condicionesDe(
  { delReparto }: DependenciasDelReparto,
  trabajadorIds: string[],
  fecha: string,
): Promise<Map<string, CondicionDelReparto>> {
  const condiciones = await delReparto.condicionesDeLaFecha(trabajadorIds, fecha);
  const sin = trabajadorIds.filter((id) => !condiciones.has(id));
  if (sin.length === 0) return condiciones;
  const nombres = await delReparto.nombres(sin);
  throw new AsistentesSinCondicion(sin.map((id) => nombres.get(id) ?? 'una persona que usted no ve'));
}

/** Con las personas bloqueadas se relee: si alguien cambió de grupo mientras tanto, se vuelve a intentar. */
export function exigirQueNadieCambiara(
  antes: Map<string, CondicionDelReparto>,
  ahora: Map<string, CondicionDelReparto>,
): void {
  for (const [trabajadorId, condicion] of antes) {
    if (ahora.get(trabajadorId)?.grupoDePagoId !== condicion.grupoDePagoId) throw new RepartoCambiado();
  }
}
