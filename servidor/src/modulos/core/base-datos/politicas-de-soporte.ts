import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { rolAplicacion } from './columnas.js';

/**
 * Políticas de una tabla de toda la instalación que solo crece y que **solo soporte** agrega (parámetros legales):
 * todos leen, pero el `insert` exige que el usuario de la transacción sea superacceso
 * (`core.es_superacceso_de_la_transaccion()`). Sin política de cambio ni de borrado, RLS los rechaza. A diferencia de
 * `politicasDeSoloAgregarEnLaInstalacion`, una cuenta no puede insertar filas que cambien las cifras de las demás.
 */
export const politicasDeSoloAgregarPorSoporte = () => [
  pgPolicy('agregar_solo_soporte', {
    as: 'permissive',
    for: 'insert',
    to: rolAplicacion,
    withCheck: sql`core.es_superacceso_de_la_transaccion()`,
  }),
  pgPolicy('leer_en_la_instalacion', { as: 'permissive', for: 'select', to: rolAplicacion, using: sql`true` }),
];
