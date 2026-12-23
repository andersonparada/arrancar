import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { usos } from '../../../parcelas/infraestructura/persistencia/usos.tablas.js';
import { animales } from './animales.tablas.js';
import { potreros } from './potreros.tablas.js';

const conUsoDePastoreo = (fecha: string) =>
  sql`exists (select 1 from ${usos} where ${usos.parcelaId} = ${parcelas.id} and ${usos.uso} = 'pastoreo'
    and ${usos.desde} <= ${fecha} and (${usos.hasta} is null or ${usos.hasta} >= ${fecha}))`;

const conAnimales = sql`exists (select 1 from ${animales} where ${animales.parcelaId} = ${parcelas.id}
  and ${animales.estado} = 'en_hato')`;

const conDatosDePotrero = sql`exists (select 1 from ${potreros} where ${potreros.parcelaId} = ${parcelas.id}
  and coalesce(${potreros.tipoDePasto}, ${potreros.fuenteDeAgua}, ${potreros.capacidadUa}::text,
    ${potreros.diasDeDescanso}::text, ${potreros.observaciones}) is not null)`;

/**
 * Las parcelas «de pastoreo» en la fecha (MOD-VIS-2): con uso Pastoreo vigente, con animales en ellas o con datos de
 * potrero escritos. Las demás no se ocultan: se ofrecen después. La seguridad (RLS) limita lo que ve cada quien.
 */
export async function parcelasDePastoreo(fecha: string): Promise<Set<string>> {
  const filas = await transaccionEnCurso()
    .select({ id: parcelas.id })
    .from(parcelas)
    .where(sql`${conUsoDePastoreo(fecha)} or ${conAnimales} or ${conDatosDePotrero}`);
  return new Set(filas.map(({ id }) => id));
}
