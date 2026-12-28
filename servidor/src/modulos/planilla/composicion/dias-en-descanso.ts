import { ArreglosDeDiaComun } from '../aplicacion/casos-uso/planillas/arreglos-de-dia-comun.js';
import type { DependenciasDeCalculo } from '../aplicacion/casos-uso/planillas/dependencias-de-calculo.js';
import { ResolverDiasEnDescanso } from '../aplicacion/casos-uso/planillas/resolver-dias-en-descanso.js';
import { VolverADiaComun } from '../aplicacion/casos-uso/planillas/volver-a-dia-comun.js';
import { DiasComunesEnDescanso } from '../aplicacion/dias-comunes-en-descanso.js';
import { RecargosEnDiaComun } from '../aplicacion/recargos-en-dia-comun.js';
import { ConsultasDeDiasComunesDrizzle } from '../infraestructura/persistencia/consultas-de-dias-comunes.drizzle.js';
import type { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { descansosDeLasPersonas } from './descansos.js';
import { dependenciasDeNovedades } from './novedades.js';

/** Los días comunes en asueto o descanso de una planilla (BONI-1). */
export const diasComunesEnDescanso = () =>
  new DiasComunesEnDescanso(new ConsultasDeDiasComunesDrizzle(), descansosDeLasPersonas());

/** Los recargos que quedaron en una fecha que ya es común (QA-15). */
export const recargosEnDiaComun = () =>
  new RecargosEnDiaComun(new ConsultasDeDiasComunesDrizzle(), descansosDeLasPersonas());

export function resolverDiasEnDescanso(
  dependencias: DependenciasDeCalculo,
  planillas: RepositorioDePlanillasDrizzle,
): ResolverDiasEnDescanso {
  const novedades = dependenciasDeNovedades(planillas);
  const consultas = new ConsultasDeDiasComunesDrizzle();
  const arreglos = new ArreglosDeDiaComun(novedades, consultas);
  const volver = new VolverADiaComun(arreglos, consultas, novedades.consultas);
  return new ResolverDiasEnDescanso(dependencias, arreglos, volver);
}
