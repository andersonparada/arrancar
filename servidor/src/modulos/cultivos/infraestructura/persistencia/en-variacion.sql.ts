import { sql, type SQL } from 'drizzle-orm';

/**
 * Lo que las planillas cargaron a la siembra (con sus reversas) menos lo que de eso está en su auxiliar: la mano de obra
 * que quedó en variación de producción por estar ya cerrada. Negativo: lo anulado que sigue en su costo.
 */
export const enVariacionDe = (cicloId: SQL): SQL => sql`(
  coalesce((select sum(case when p.tipo = 'reversa' then -1 else 1 end * (p.salarial + p.cargas - p.liberaciones))
              from cultivos.costos_de_planilla p where p.ciclo_id = ${cicloId}), 0)
  - coalesce((select sum(k.monto) from cultivos.costos_del_ciclo k
               where k.ciclo_id = ${cicloId} and k.origen = 'planilla'), 0))::numeric(14, 2)`;
