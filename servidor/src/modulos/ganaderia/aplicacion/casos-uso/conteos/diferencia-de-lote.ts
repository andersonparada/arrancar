import type { Conteo } from '../../../dominio/conteo.js';
import { saldoAl } from '../../../dominio/saldo-diario.js';
import { vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

interface Corte {
  loteId: string;
  categoria: string;
  /** Si se pregunta por lo que falta o por lo que sobra. */
  clase: 'faltante' | 'sobrante';
}

/**
 * Lo que sigue sin anotar de la diferencia de un lote en un conteo cerrado: nunca más que la del conteo ni que la que
 * queda hoy en el libro a la fecha del conteo, para no registrar dos veces la misma diferencia (sea cual sea el camino
 * por el que ya se anotó).
 */
export async function diferenciaPendiente(
  { repositorio, libro }: Pick<DependenciasDeConteos, 'repositorio' | 'libro'>,
  conteo: Conteo,
  { loteId, categoria, clase }: Corte,
): Promise<number> {
  const lineas = await repositorio.lineas(conteo.id);
  const linea = lineas.find((l) => l.loteId === loteId && l.categoria === categoria);
  if (!linea) return 0;
  const { cabezasContadas: contadas, cabezasEnSistema } = linea;
  const saldo = saldoAl(vigentes(await libro.delLote(loteId)), conteo.instantanea().fecha, categoria);
  const signo = clase === 'faltante' ? 1 : -1;
  return Math.max(0, Math.min(signo * ((cabezasEnSistema ?? 0) - contadas), signo * (saldo - contadas)));
}
