import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { MovimientoDeLote, PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import { exigirPonedorasEnLosDiasConHuevos } from '../../../dominio/ponedoras.js';
import { anotaHuevos } from '../../../dominio/registro-diario.js';
import { exigirAnulacionSinPerderRetiro } from '../../../dominio/pasos-y-retiros.js';
import { exigirQueSePuedaQuitar } from '../../../dominio/saldo-diario.js';
import { exigirSinTrasladoPosterior } from '../../../dominio/traslados-de-lote.js';
import type { RepositorioRegistrosDiarios } from '../../puertos/repositorio-registros-diarios.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RetirosDeLotes } from '../../puertos/retiros-de-lotes.js';
import { vigentes } from './libro-del-lote.js';

interface Fuentes {
  movimientos: Pick<RepositorioMovimientosDeLote, 'delLote'>;
  /** Solo al anular lo que mueve cabezas entre lotes. */
  retiros?: Pick<RetirosDeLotes, 'tratamientosPosteriores'>;
  /** Donde se anotan huevos: al anular lo que mete aves. */
  registros?: Pick<RepositorioRegistrosDiarios, 'delLote'>;
}

async function fechasConHuevos({ registros }: Fuentes, loteId: string): Promise<string[]> {
  const anotados = (await registros?.delLote(loteId)) ?? [];
  return anotados
    .map((registro) => registro.instantanea())
    .filter((registro) => registro.estado === 'vigente' && anotaHuevos(registro))
    .map((registro) => registro.fecha);
}

/** La entrada de cabezas que venían de otro lote: su salida no está entre las del mismo lote. */
const vieneDeOtroLote = (fila: PropiedadesDeMovimiento, delLote: readonly PropiedadesDeMovimiento[]): boolean =>
  (fila.tipo === 'paso_entrada' || fila.tipo === 'traslado_entrada') &&
  !delLote.some((otra) => otra.parId === fila.parId && otra.id.valor !== fila.id.valor);

async function exigirRetiroQueNoSePierde(
  { retiros }: Fuentes,
  quedan: PropiedadesDeMovimiento[],
  quitadas: PropiedadesDeMovimiento[],
): Promise<void> {
  if (!retiros) return;
  for (const entrada of quitadas.filter((fila) => vieneDeOtroLote(fila, quitadas))) {
    const desde = sumarDias(entrada.fecha, -1);
    exigirAnulacionSinPerderRetiro(quedan, await retiros.tratamientosPosteriores(entrada.loteId, desde));
  }
}

/**
 * Lo que se revisa antes de anular filas del libro (de uno o dos lotes, ya bloqueados).
 * @throws AnteriorAUnTraslado, SaldoDeLoteInsuficiente o AnulacionSinRetiro.
 */
export async function exigirQueSePuedanAnular(fuentes: Fuentes, filas: readonly MovimientoDeLote[]): Promise<void> {
  const anuladas = new Set(filas.map((m) => m.id.valor));
  for (const loteId of new Set(filas.map((m) => m.instantanea().loteId))) {
    const libro = vigentes(await fuentes.movimientos.delLote(loteId));
    exigirSinTrasladoPosterior(libro, anuladas);
    const quedan = libro.filter((m) => !anuladas.has(m.id.valor));
    const quitadas = filas.map((m) => m.instantanea()).filter((m) => m.loteId === loteId);
    exigirQueSePuedaQuitar(quedan, quitadas);
    await exigirRetiroQueNoSePierde(fuentes, quedan, quitadas);
    exigirPonedorasEnLosDiasConHuevos({ antes: libro, despues: quedan }, await fechasConHuevos(fuentes, loteId));
  }
}
