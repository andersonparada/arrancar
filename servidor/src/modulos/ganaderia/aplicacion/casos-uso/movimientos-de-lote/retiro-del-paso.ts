import type { Lote } from '../../../dominio/lote.js';
import type { NuevoMovimiento, PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import { exigirCabezasTratadas } from '../../../dominio/pasos-y-retiros.js';
import type { RetiroDeCarneVigenteDto, RetiroDeHuevosVigenteDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { vigentes } from './libro-del-lote.js';
import { exigirQueNadaSeHayaIdoSinRetiro } from './sin-pasos-sin-retiro.js';

/** Los dos lotes y el libro vigente del de origen. */
export interface LotesDelPaso {
  origen: Lote;
  destino: Lote;
  libro: readonly PropiedadesDeMovimiento[];
}

/** Los retiros que se llevan las cabezas; el de huevos, solo en aves. */
export interface RetirosDelPaso {
  carne: RetiroDeCarneVigenteDto | null;
  huevos: RetiroDeHuevosVigenteDto | null;
}

type Heredado = Pick<
  NuevoMovimiento,
  'retiroDeCarneHasta' | 'retiroProductoId' | 'retiroDeHuevosHasta' | 'retiroDeHuevosProductoId'
>;

const deCarneHeredado = (carne: RetiroDeCarneVigenteDto | null | undefined) =>
  carne ? { retiroDeCarneHasta: carne.retiroDeCarneHasta, retiroProductoId: carne.productoId } : {};

const deHuevosHeredado = (huevos: RetiroDeHuevosVigenteDto | null | undefined) =>
  huevos ? { retiroDeHuevosHasta: huevos.retiroDeHuevosHasta, retiroDeHuevosProductoId: huevos.productoId } : {};

/** Lo que la entrada del lote que recibe guarda de esos retiros. */
export const retirosHeredados = (retiros: RetirosDelPaso | null): Partial<Heredado> => ({
  ...deCarneHeredado(retiros?.carne),
  ...deHuevosHeredado(retiros?.huevos),
});

async function exigirQueElDestinoNoLosPierda(
  movimientos: DependenciasDeMovimientos['movimientos'],
  { destino, fecha }: { destino: Lote; fecha: string },
  { carne, huevos }: RetirosDelPaso,
): Promise<void> {
  if (!carne && !huevos) return;
  const comun = {
    libro: vigentes(await movimientos.delLote(destino.id.valor)),
    codigo: destino.instantanea().codigo,
    desde: fecha,
  };
  const deCarne = carne?.retiroDeCarneHasta ?? null;
  await exigirQueNadaSeHayaIdoSinRetiro(movimientos, { ...comun, hasta: deCarne, deQue: 'carne' });
  const deHuevos = huevos?.retiroDeHuevosHasta ?? null;
  await exigirQueNadaSeHayaIdoSinRetiro(movimientos, { ...comun, hasta: deHuevos, deQue: 'huevos' });
}

/**
 * Los retiros que se llevan las cabezas a otro lote. Entre categorías del mismo lote no hay nada que llevar: las
 * cabezas siguen bajo el retiro del lote.
 * @throws PasoAntesDeUnaAplicacion si la fecha deja atrás una aplicación posterior del origen.
 * @throws PasoSinRetiro si del destino ya salieron cabezas que habrían tenido que llevarlo.
 */
export async function retiroDelPaso(
  { retiros, movimientos }: Pick<DependenciasDeMovimientos, 'retiros' | 'movimientos'>,
  { origen, destino, libro }: LotesDelPaso,
  paso: { fecha: string; cabezas: number },
): Promise<RetirosDelPaso | null> {
  const origenId = origen.id.valor;
  if (origenId === destino.id.valor) return null;
  exigirCabezasTratadas(libro, await retiros.tratamientosPosteriores(origenId, paso.fecha), paso);
  const delPaso = {
    carne: await retiros.deCarne(origenId, paso.fecha),
    huevos: await retiros.deHuevos(origenId, paso.fecha),
  };
  await exigirQueElDestinoNoLosPierda(movimientos, { destino, fecha: paso.fecha }, delPaso);
  return delPaso;
}
