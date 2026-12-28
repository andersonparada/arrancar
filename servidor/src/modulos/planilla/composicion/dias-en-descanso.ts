import { ArreglosDeDiaComun } from '../aplicacion/casos-uso/planillas/arreglos-de-dia-comun.js';
import type { DependenciasDeCalculo } from '../aplicacion/casos-uso/planillas/dependencias-de-calculo.js';
import { ResolverDiasEnDescanso } from '../aplicacion/casos-uso/planillas/resolver-dias-en-descanso.js';
import { DiasComunesEnDescanso } from '../aplicacion/dias-comunes-en-descanso.js';
import { ConsultasDeDiasComunesDrizzle } from '../infraestructura/persistencia/consultas-de-dias-comunes.drizzle.js';
import type { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { descansosDeLasPersonas } from './descansos.js';
import { dependenciasDeNovedades } from './novedades.js';

/** Los días comunes en asueto o descanso de una planilla (BONI-1). */
export const diasComunesEnDescanso = () =>
  new DiasComunesEnDescanso(new ConsultasDeDiasComunesDrizzle(), descansosDeLasPersonas());

export function resolverDiasEnDescanso(
  dependencias: DependenciasDeCalculo,
  planillas: RepositorioDePlanillasDrizzle,
): ResolverDiasEnDescanso {
  const arreglos = new ArreglosDeDiaComun(dependenciasDeNovedades(planillas), new ConsultasDeDiasComunesDrizzle());
  return new ResolverDiasEnDescanso(dependencias, arreglos);
}
