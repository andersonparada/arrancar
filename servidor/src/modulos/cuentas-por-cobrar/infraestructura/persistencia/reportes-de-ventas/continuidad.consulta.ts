import { sql } from 'drizzle-orm';
import type { ContinuidadLeida } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { filasDe } from './comunes.sql.js';

/**
 * La continuidad de cada numeración en un año (y en la serie sin reinicio): la función de la base la da completa aunque
 * quien pide no vea todas las cajas (SEG-NC4 a). La numeración de una caja pide el acceso a esa caja (§25.10).
 */
export function continuidad(anio: number): Promise<ContinuidadLeida[]> {
  return filasDe<Record<string, unknown>>(sql`
    select n.nombre as numeracion, n.prefijo, a.anio, r.primero, r.ultimo, r.emitidos, r.vigentes, r.anulados,
           r.cantidad_de_faltantes as faltantes, r.faltantes as "numerosFaltantes", null::integer as "numeroInicial"
      from cuentas_por_cobrar.numeraciones_de_control n
     cross join (values (${anio}::integer), (0)) a(anio)
     cross join lateral cuentas_por_cobrar.continuidad_de_numeracion(n.id, a.anio) r
     where r.emitidos > 0
       and (n.caja_id is null or exists (select 1 from cuentas_por_cobrar.cajas c where c.id = n.caja_id))
     order by n.nombre, n.prefijo, a.anio`) as unknown as Promise<ContinuidadLeida[]>;
}
