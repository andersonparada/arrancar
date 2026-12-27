import type { Lote } from '../../../dominio/lote.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import { exigirCabezasTratadas, exigirSinPasosSinRetiro } from '../../../dominio/pasos-y-retiros.js';
import type { RetiroDeCarneVigenteDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { vigentes } from './libro-del-lote.js';
import { paresCubiertos } from './pares-cubiertos.js';

/** Los dos lotes y el libro vigente del de origen. */
export interface LotesDelPaso {
  origen: Lote;
  destino: Lote;
  libro: readonly PropiedadesDeMovimiento[];
}

/**
 * El retiro de carne que se llevan las cabezas a otro lote. Entre categorías del mismo lote no hay nada que llevar: las
 * cabezas siguen bajo el retiro del lote.
 * @throws PasoAntesDeUnaAplicacion si la fecha deja atrás una aplicación posterior del origen.
 * @throws PasoSinRetiro si del destino ya salieron cabezas que habrían tenido que llevarlo.
 */
export async function retiroDelPaso(
  { retiros, movimientos }: Pick<DependenciasDeMovimientos, 'retiros' | 'movimientos'>,
  { origen, destino, libro }: LotesDelPaso,
  paso: { fecha: string; cabezas: number },
): Promise<RetiroDeCarneVigenteDto | null> {
  const origenId = origen.id.valor;
  if (origenId === destino.id.valor) return null;
  exigirCabezasTratadas(libro, await retiros.tratamientosPosteriores(origenId, paso.fecha), paso);
  const retiro = await retiros.deCarne(origenId, paso.fecha);
  if (!retiro) return null;
  const delDestino = vigentes(await movimientos.delLote(destino.id.valor));
  const periodo = { desde: paso.fecha, hasta: retiro.retiroDeCarneHasta! };
  const cubiertos = await paresCubiertos(movimientos, delDestino, periodo);
  exigirSinPasosSinRetiro(delDestino, { ...periodo, codigo: destino.instantanea().codigo, cubiertos });
  return retiro;
}
