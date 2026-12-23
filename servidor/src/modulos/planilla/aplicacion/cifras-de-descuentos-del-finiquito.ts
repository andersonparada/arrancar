import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { MinimoDeLey } from '../dominio/salario-minimo.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { LectorDeDepartamentosDeLocalidades } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

type Cifras = Pick<LectorDeCifras, 'parametro' | 'circunscripcionDe' | 'salarioMinimo'>;
type Parametros = DatosDeDescuentosDelFiniquito['parametros'];

/** Los topes de ley de los embargos vigentes a una fecha. */
export async function parametrosDeEmbargoA(cifras: Pick<Cifras, 'parametro'>, fecha: string): Promise<Parametros> {
  const valor = async (clave: Parameters<Cifras['parametro']>[0]) => (await cifras.parametro(clave, fecha)).valor;
  return {
    embargoAlimentosMaxPct: await valor('embargo_alimentos_max_pct'),
    embargoComunMaxPct: await valor('embargo_comun_max_pct'),
    embargoAdicionalConAlimentosPct: await valor('embargo_adicional_con_alimentos_pct'),
    embargoTotalMaxConAlimentosPct: await valor('embargo_total_max_con_alimentos_pct'),
  };
}

/** Los topes vigentes a la fecha de fin de cada relación (§37.6), una lectura por fecha. */
export async function parametrosDeLasRelaciones(
  cifras: Pick<Cifras, 'parametro'>,
  relaciones: readonly RelacionPorLiquidar[],
): Promise<Map<string, Parametros>> {
  const resultado = new Map<string, Parametros>();
  for (const { fechaDeFin } of relaciones) {
    if (!resultado.has(fechaDeFin)) resultado.set(fechaDeFin, await parametrosDeEmbargoA(cifras, fechaDeFin));
  }
  return resultado;
}

async function minimoDe(
  cifras: Cifras,
  relacion: RelacionPorLiquidar,
  departamento: string,
): Promise<MinimoDeLey | null> {
  const circunscripcion = await cifras.circunscripcionDe(departamento, relacion.fechaDeFin);
  if (circunscripcion === null) return null;
  try {
    const salario = await cifras.salarioMinimo(
      relacion.actividad,
      circunscripcion.circunscripcion,
      relacion.fechaDeFin,
    );
    return { diario: aCentavos(salario.diario), mensual: aCentavos(salario.mensual) };
  } catch (error) {
    if (error instanceof ParametroSinVigencia) return null;
    throw error;
  }
}

/** El mínimo (diario y mensual, en centavos) de la actividad de cada relación y la circunscripción de su localidad; nulo si no se sabe. */
export async function minimosDeLasRelaciones(
  dependencias: { cifras: Cifras; localidades: LectorDeDepartamentosDeLocalidades },
  relaciones: readonly RelacionPorLiquidar[],
): Promise<Map<string, MinimoDeLey | null>> {
  const { cifras, localidades } = dependencias;
  const codigos = await localidades.codigos([...new Set(relaciones.map((r) => r.localidadId))]);
  const resultado = new Map<string, MinimoDeLey | null>();
  for (const relacion of relaciones) {
    const departamento = codigos.get(relacion.localidadId) ?? null;
    const minimo = departamento === null ? null : await minimoDe(cifras, relacion, departamento);
    resultado.set(relacion.relacionId, minimo);
  }
  return resultado;
}
