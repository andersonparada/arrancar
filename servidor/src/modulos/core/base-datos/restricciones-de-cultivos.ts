import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * Cultivos (`diseno-cultivos.md` §5.18): los catálogos de CU-1 no llevan restricción de privilegios y están
 * clasificados a propósito (`null`). Cada paso que suma tablas de movimiento (ciclos, labores, auxiliar de costos…)
 * suma aquí las suyas con lo que `arrancar_app` nunca debe hacer.
 */
export const RESTRICCIONES_DE_CULTIVOS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'cultivos.cultivos': null,
  'cultivos.variedades': null,
  'cultivos.productos_de_cultivo': null,
  'cultivos.rubros': null,
  'cultivos.tipos_de_labor': null,
  'cultivos.destinos': null,
  'cultivos.jornaleros': null,
  'cultivos.datos_de_insumos': null,
  'cultivos.siembras_de_catalogos': null,
};
