import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ParametrosDeCosecha } from '../../puertos/cosechas.js';

/**
 * La configuración con que se costea la cosecha de un ciclo (ajuste C, respuesta del 2026-12-15): la primera cosecha
 * copia en el ciclo `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada`, y todas las siguientes usan esa
 * copia aunque la configuración cambie. El resto de los parámetros siempre son los vigentes.
 * @returns los parámetros por usar y si el ciclo acaba de fijar su copia (y hay que guardarlo).
 */
export function conLaConfiguracionDelCiclo(
  ciclo: Ciclo,
  vigentes: ParametrosDeCosecha,
): { parametros: ParametrosDeCosecha; fijada: boolean } {
  const fijada = ciclo.fijarConfiguracionDeCosechas(vigentes);
  return { parametros: { ...vigentes, ...ciclo.configuracionDeCosechas }, fijada };
}
