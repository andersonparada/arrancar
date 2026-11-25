import { ultimoDiaDelMes } from '../../../dominio/reportes/corte.js';
import { CorteAnteriorAlPrimerCierre, CorteSinCerrar, SinMesCerrado } from '../../../dominio/errores-de-reportes.js';
import type { Cierres } from '../../puertos/cierres.js';
import type { CorteDeReporte } from '../../puertos/consultas-de-reportes.js';

/** El mes cerrado más reciente: hasta él hay cuotas guardadas. @throws SinMesCerrado si todavía no hay ninguno. */
export async function ultimoMesCerradoOError(cierres: Pick<Cierres, 'ultimoMesCerrado'>): Promise<string> {
  const ultimo = await cierres.ultimoMesCerrado();
  if (!ultimo) throw new SinMesCerrado();
  return ultimo;
}

/** Con qué cierres se valida un corte: el primero y el último mes cerrados. */
export type CierresDelCorte = Pick<Cierres, 'ultimoMesCerrado' | 'primerMesCerrado'>;

/**
 * La fecha de corte de un reporte: el mes pedido o, sin pedirlo, el último mes cerrado (§13).
 * @throws SinMesCerrado si no hay meses cerrados.
 * @throws CorteSinCerrar si el mes pedido es posterior al último cerrado.
 * @throws CorteAnteriorAlPrimerCierre si es anterior al primer mes cerrado (no hay cuotas ni cierre que lo respalde).
 */
export async function corteDelReporte(cierres: CierresDelCorte, pedido: string | undefined): Promise<CorteDeReporte> {
  const ultimo = await ultimoMesCerradoOError(cierres);
  if (pedido && pedido > ultimo) throw new CorteSinCerrar(pedido, ultimo);
  const primero = await cierres.primerMesCerrado();
  if (pedido && primero && pedido < primero) throw new CorteAnteriorAlPrimerCierre(pedido, primero);
  const periodo = pedido ?? ultimo;
  return { periodo, ultimoDia: ultimoDiaDelMes(periodo) };
}
