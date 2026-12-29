import { sql } from 'drizzle-orm';
import { cambios } from './cambios.tablas.js';
import { renglones } from './renglones.tablas.js';

/** Vigente = original + la suma de sus cambios. Va en una consulta sobre `renglones`. */
export const montoVigente = sql<string>`(${renglones.montoOriginal} + coalesce((
  select sum(c.monto) from ${cambios} c where c.renglon_id = ${renglones}.id
), 0))::numeric(14, 2)`;
