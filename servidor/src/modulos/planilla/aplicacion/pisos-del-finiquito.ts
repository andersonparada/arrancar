import { minimoDiarioDeVacaciones } from '../dominio/calculo/finiquito/piso-de-vacaciones.js';
import type { Fraccion } from '../dominio/calculo/fraccion.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { DatosPorRelacion } from './liquidacion-de-las-relaciones.js';
import { MinimosPorFecha } from './minimos-por-fecha.js';
import type { LectorDeDepartamentosDeLocalidades } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

export interface FuentesDelPiso {
  cifras: Pick<LectorDeCifras, 'parametro' | 'salarioMinimo' | 'circunscripcionDe'>;
  localidades: LectorDeDepartamentosDeLocalidades;
}

/** El mínimo diario de cada relación a su fecha de fin, para sus vacaciones; sin cifra o sin departamento, sin piso. */
async function pisosDeVacaciones(
  { cifras, localidades }: FuentesDelPiso,
  relaciones: readonly RelacionPorLiquidar[],
): Promise<Map<string, Fraccion>> {
  const codigos = await localidades.codigos(relaciones.map(({ localidadId }) => localidadId));
  const minimos = new MinimosPorFecha(cifras);
  const pisos = new Map<string, Fraccion>();
  for (const relacion of relaciones) {
    const { relacionId, localidadId, actividad, fechaDeFin } = relacion;
    const departamento = codigos.get(localidadId) ?? null;
    const minimo = await minimos.de({ actividad, departamento, fecha: fechaDeFin });
    if (minimo !== null) pisos.set(relacionId, minimoDiarioDeVacaciones(relacion, minimo));
  }
  return pisos;
}

/** Lo propio de cada relación con el piso de sus vacaciones. */
export async function conPisosDeVacaciones(
  fuentes: FuentesDelPiso,
  { relaciones, propios }: { relaciones: readonly RelacionPorLiquidar[]; propios: DatosPorRelacion },
): Promise<DatosPorRelacion> {
  const pisos = await pisosDeVacaciones(fuentes, relaciones);
  return new Map([...propios].map(([id, propio]) => [id, { ...propio, pisoDeVacaciones: pisos.get(id) ?? null }]));
}
