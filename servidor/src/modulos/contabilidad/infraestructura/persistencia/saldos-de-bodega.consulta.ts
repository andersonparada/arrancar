import { and, eq, inArray, lt, sql, type SQL } from 'drizzle-orm';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { EVENTOS_DE_SALDO_INICIAL_DE_BODEGA } from '../../dominio/hechos/reglas/inventarios-saldos-iniciales.js';
import { hechos } from './hechos.tablas.js';

const NOMBRES = [...EVENTOS_DE_SALDO_INICIAL_DE_BODEGA];

/** El evento de un saldo de bodega que entra en la apertura: con inicio, solo el de fecha anterior a él. */
export const eventoDeSaldoQueEspera = (antesDe: string | null): SQL =>
  and(
    inArray(registroDeEventos.nombre, NOMBRES),
    antesDe ? sql`coalesce(${registroDeEventos.datos} ->> 'fecha' < ${antesDe}, false)` : undefined,
  )!;

/** Lo mismo de un saldo que ya llegó a hecho y sigue pendiente; uno con error no espera: se ve como siempre. */
export const hechoDeSaldoQueEspera = (antesDe: string | null): SQL =>
  and(
    eq(hechos.estado, 'pendiente'),
    inArray(hechos.nombre, NOMBRES),
    antesDe ? lt(hechos.fechaDelHecho, antesDe) : undefined,
  )!;

/** Los saldos iniciales de bodega vigentes (ni eliminados ni reemplazados) con fecha anterior a esa, según el registro. */
export async function saldosDeBodegaAntesDe(fecha: string): Promise<number> {
  const nombres = sql.join(
    NOMBRES.map((nombre) => sql`${nombre}`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<{ total: number }>(sql`
    with eventos as (
      select e.numero, e.nombre, e.datos ->> 'movimientoId' as id, e.datos ->> 'movimientoAnteriorId' as anterior,
             e.datos ->> 'fecha' as fecha
        from ${registroDeEventos} e where e.nombre in (${nombres})
    ), ultimos as (
      select distinct on (id) id, nombre, fecha from eventos order by id, numero desc
    )
    select count(*)::int as total from ultimos u
     where u.nombre <> 'inventarios.saldo_inicial_eliminado' and u.fecha < ${fecha}
       and not exists (select 1 from eventos r where r.anterior = u.id and r.id <> u.id)`);
  return rows[0]!.total;
}
