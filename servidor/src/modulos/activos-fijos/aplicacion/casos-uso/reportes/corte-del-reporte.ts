import { sumarMeses } from '../../../dominio/depreciacion/meses.js';
import { ultimoDiaDelMes } from '../../../dominio/reportes/corte.js';
import { CorteAnteriorAlPrimerCierre, CorteSinCerrar, SinMesCerrado } from '../../../dominio/errores-de-reportes.js';
import type { Cierres } from '../../puertos/cierres.js';
import type { ConsultasDeReportes, CorteDeReporte } from '../../puertos/consultas-de-reportes.js';

/** El mes cerrado más reciente: hasta él hay cuotas guardadas. @throws SinMesCerrado si todavía no hay ninguno. */
export async function ultimoMesCerradoOError(cierres: Pick<Cierres, 'ultimoMesCerrado'>): Promise<string> {
  const ultimo = await cierres.ultimoMesCerrado();
  if (!ultimo) throw new SinMesCerrado();
  return ultimo;
}

/** Con qué se valida un corte: los cierres (primero y último mes cerrados) y el mes de la carga inicial. */
export interface LecturasDelCorte {
  cierres: CierresDelCorte;
  consultas: Pick<ConsultasDeReportes, 'mesDeLaCargaInicial'>;
}

/** Con qué cierres se valida un corte: el primero y el último mes cerrados. */
export type CierresDelCorte = Pick<Cierres, 'ultimoMesCerrado' | 'primerMesCerrado'>;

/**
 * El primer mes que sirve de corte: el primer mes cerrado o, si los saldos iniciales se cargaron al cierre del mes
 * inmediato anterior a él, ese mes (sus cifras son exactas: costo y depreciación acumulada de la carga inicial).
 */
export async function primerCorteValido({ cierres, consultas }: LecturasDelCorte): Promise<string | null> {
  const primero = await cierres.primerMesCerrado();
  if (!primero) return null;
  const carga = await consultas.mesDeLaCargaInicial();
  return carga && sumarMeses(carga, 1) === primero ? carga : primero;
}

/**
 * La fecha de corte de un reporte: el mes pedido o, sin pedirlo, el último mes cerrado (§13).
 * @throws SinMesCerrado si no hay meses cerrados.
 * @throws CorteSinCerrar si el mes pedido es posterior al último cerrado.
 * @throws CorteAnteriorAlPrimerCierre si es anterior al primer mes cerrado (salvo el mes de la carga inicial).
 */
export async function corteDelReporte(lecturas: LecturasDelCorte, pedido: string | undefined): Promise<CorteDeReporte> {
  const ultimo = await ultimoMesCerradoOError(lecturas.cierres);
  if (pedido && pedido > ultimo) throw new CorteSinCerrar(pedido, ultimo);
  const primero = await primerCorteValido(lecturas);
  if (pedido && primero && pedido < primero) throw new CorteAnteriorAlPrimerCierre(pedido, primero);
  const periodo = pedido ?? ultimo;
  return { periodo, ultimoDia: ultimoDiaDelMes(periodo) };
}
