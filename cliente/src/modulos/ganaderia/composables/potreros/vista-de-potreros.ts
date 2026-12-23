import type { Potrero } from '../../servicios/potreros.api';

/** Lo que la lista muestra: las de pastoreo y, si se piden, las demás después; `demas` es cuántas quedan aparte. */
export function vistaDePotreros(potreros: readonly Potrero[], finca: string | null, verDemas: boolean) {
  const deLaFinca = potreros.filter((potrero) => finca === null || potrero.localidadId === finca);
  const dePastoreo = deLaFinca.filter((potrero) => potrero.dePastoreo);
  const demas = deLaFinca.filter((potrero) => !potrero.dePastoreo);
  return { visibles: verDemas ? [...dePastoreo, ...demas] : dePastoreo, demas: demas.length };
}
