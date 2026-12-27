import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { lotesBloqueados, yaCapturado } from './libro-del-lote.js';

interface Captura {
  clave: string;
  fecha: string;
  /** En el orden en que se guardaron: el renglón de cada una es su posición. */
  lineas: { loteId: string; categoria: string; cabezas: number }[];
}

/**
 * El primer movimiento de la compra o la venta que ya guardó esa clave. Bloquea antes los lotes: si la misma captura
 * llega dos veces a la vez, la segunda espera y la encuentra.
 * @throws ClaveDeCapturaReutilizada si la clave guardó otra cosa o la usó otra persona.
 */
export async function capturaDeDocumento(
  operador: Operador,
  dependencias: Pick<DependenciasDeMovimientos, 'lotes' | 'movimientos'>,
  { clave, fecha, lineas }: Captura,
): Promise<PropiedadesDeMovimiento | null> {
  await lotesBloqueados(
    dependencias,
    lineas.map((linea) => linea.loteId),
  );
  const renglones = lineas.map(({ loteId, categoria, cabezas }, i) => {
    return { renglon: i + 1, loteId, fecha, categoria, cabezas };
  });
  if (!(await yaCapturado(operador, dependencias, { clave, renglones }))) return null;
  const [primero] = await dependencias.movimientos.porClave(clave);
  return primero!.movimiento.instantanea();
}
