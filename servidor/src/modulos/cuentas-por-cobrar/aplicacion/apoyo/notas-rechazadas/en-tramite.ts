import type { NotasRechazadas } from '../../puertos/puertos-de-notas-rechazadas.js';
import { hechosDe } from './hechos.js';

/** Alguna nota de la venta que la SAT rechazó ya se pidió de nuevo y el certificador no ha respondido. */
export async function hayReemplazoEnTramite(
  rechazadas: Pick<NotasRechazadas, 'deLaVenta'>,
  ventaId: string,
): Promise<boolean> {
  return (await rechazadas.deLaVenta(ventaId)).some((nota) => hechosDe(nota).enTramite);
}
