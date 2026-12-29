import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * Producción (`PRODUCCION.md` §17): clasifica todas sus tablas. Las de recetas admiten `delete` (lo publicado lo
 * protege un disparador).
 */
export const RESTRICCIONES_DE_PRODUCCION: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'produccion.recetas': null,
  'produccion.versiones': null,
  'produccion.renglones': null,
  'produccion.articulos_de_renglon': null,
};
