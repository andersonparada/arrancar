import type { Lote } from '../../../dominio/lote.js';
import { exigirCabezasTratadas, exigirSinPasosSinRetiro } from '../../../dominio/pasos-y-retiros.js';
import type { RetiroDeCarneVigenteDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { vigentes } from './libro-del-lote.js';

/**
 * El retiro de carne que se llevan las cabezas a otro lote. Entre categorías del mismo lote no hay nada que revisar.
 * @throws PasoAntesDeUnaAplicacion si la fecha deja atrás una aplicación posterior del origen.
 * @throws PasoSinRetiro si del destino ya salieron cabezas que habrían tenido que llevarlo.
 */
export async function retiroDelPaso(
  { retiros, movimientos }: Pick<DependenciasDeMovimientos, 'retiros' | 'movimientos'>,
  { origen, destino }: { origen: Lote; destino: Lote },
  paso: { fecha: string; cabezas: number },
): Promise<RetiroDeCarneVigenteDto | null> {
  const origenId = origen.id.valor;
  const retiro = await retiros.deCarne(origenId, paso.fecha);
  if (origenId === destino.id.valor) return retiro;
  const tratamientos = await retiros.tratamientosPosteriores(origenId, paso.fecha);
  exigirCabezasTratadas(vigentes(await movimientos.delLote(origenId)), tratamientos, paso);
  if (retiro) {
    const libro = vigentes(await movimientos.delLote(destino.id.valor));
    const { codigo } = destino.instantanea();
    exigirSinPasosSinRetiro(libro, { desde: paso.fecha, hasta: retiro.retiroDeCarneHasta!, codigo });
  }
  return retiro;
}
