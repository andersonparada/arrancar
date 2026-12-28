import { salidasAOtroLote } from '../../../dominio/pasos-y-retiros.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';

/**
 * Los pares de las salidas a otro lote cuya entrada ya se llevó un retiro de esa clase que llega hasta `hasta`: con
 * ellos no se pierde nada al anotar ahora ese retiro.
 */
export async function paresCubiertos(
  movimientos: Pick<RepositorioMovimientosDeLote, 'delPar'>,
  libro: readonly PropiedadesDeMovimiento[],
  periodo: { desde: string; hasta: string; deQue?: 'carne' | 'huevos' },
): Promise<Set<string>> {
  const cubiertos = new Set<string>();
  const campo = periodo.deQue === 'huevos' ? 'retiroDeHuevosHasta' : 'retiroDeCarneHasta';
  for (const { parId } of salidasAOtroLote(libro, periodo)) {
    const filas = await movimientos.delPar(parId!);
    if (filas.some((m) => (m.instantanea()[campo] ?? '') >= periodo.hasta)) cubiertos.add(parId!);
  }
  return cubiertos;
}
