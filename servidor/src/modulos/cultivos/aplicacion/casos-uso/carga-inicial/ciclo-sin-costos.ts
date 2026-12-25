import type { Ciclo } from '../../../dominio/ciclo.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import { PlantacionConCostoDeFormacion } from '../../../dominio/errores-de-saldo-inicial.js';
import type { PlantacionDto } from '../../dto/plantacion.dto.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import { cicloDeFormacionDe } from '../plantaciones/dependencias-de-produccion.js';
import { soloSaldoInicialQuitado } from './filas-del-saldo-inicial.js';

/**
 * El ciclo de formación de una plantación que se quiere ligar a un activo que ya existía: abierto y sin costo vigente,
 * solo admite un saldo inicial ya quitado, con su fila contraria.
 * @throws CicloNoAbierto si el ciclo ya no está abierto.
 * @throws PlantacionConCostoDeFormacion si la formación tiene costos en el sistema.
 */
export async function cicloSinCostos(
  dependencias: { ciclos: RepositorioCiclos; auxiliar: AuxiliarDeCostos },
  plantacion: PlantacionDto,
): Promise<Ciclo> {
  const ciclo = await cicloDeFormacionDe(dependencias.ciclos, plantacion);
  if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
  const { filas } = await dependencias.auxiliar.deCiclo(ciclo.id.valor);
  if (ciclo.instantanea().saldoInicialEn !== null || !soloSaldoInicialQuitado(filas))
    throw new PlantacionConCostoDeFormacion();
  return ciclo;
}
