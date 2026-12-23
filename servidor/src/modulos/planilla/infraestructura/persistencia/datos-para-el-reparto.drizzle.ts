import { asc, eq, ilike, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { PersonaFueraDeLaFechaDto } from '../../aplicacion/dto/datos-para-el-reparto.dto.js';
import type { JornadaAnterior } from '../../aplicacion/puertos/puertos-de-reparto.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const TOPE = 10;

export async function jornadasAnteriores(cuadrillaId: string, antesDe: string): Promise<JornadaAnterior[]> {
  const { rows } = await transaccionEnCurso().execute<{ jornada_id: string; fecha: string; personas: number }>(sql`
    select jornada_id, fecha::text, personas
      from planilla.jornadas_anteriores_sin_repartir(${cuadrillaId}::uuid, ${antesDe}::date)`);
  return rows.map(({ jornada_id: jornadaId, fecha, personas }) => ({ jornadaId, fecha, personas }));
}

/**
 * Las relaciones de cada persona que coincide, de las que el usuario ve: sin una que cubra la fecha, o empieza después
 * (`trabajaDesde`) o ya terminó (`terminoEl`).
 */
export async function sinRelacionEnLaFecha(buscar: string, fecha: string): Promise<PersonaFueraDeLaFechaDto[]> {
  const patron = `%${buscar.replace(/[%_\\]/g, '\\$&')}%`;
  const inicio = relacionesLaborales.fechaDeInicio;
  const fin = relacionesLaborales.fechaDeFin;
  return transaccionEnCurso()
    .select({
      trabajadorId: trabajadores.id,
      nombre: terceros.nombreMostrar,
      codigo: trabajadores.codigo,
      trabajaDesde: sql<string | null>`(min(${inicio}) filter (where ${inicio} > ${fecha}))::text`,
      terminoEl: sql<string | null>`(case when count(*) filter (where ${inicio} > ${fecha}) = 0
        then max(${fin}) end)::text`,
    })
    .from(trabajadores)
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .innerJoin(relacionesLaborales, eq(relacionesLaborales.trabajadorId, trabajadores.id))
    .where(or(ilike(terceros.nombreMostrar, patron), ilike(trabajadores.codigo, patron)))
    .groupBy(trabajadores.id, terceros.nombreMostrar, trabajadores.codigo)
    .having(sql`not bool_or(${inicio} <= ${fecha} and (${fin} is null or ${fin} >= ${fecha}))`)
    .orderBy(asc(terceros.nombreMostrar))
    .limit(TOPE);
}
