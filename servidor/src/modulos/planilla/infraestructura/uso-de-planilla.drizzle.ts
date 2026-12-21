import { and, eq, gt, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { UsoDePlanilla } from '../aplicacion/puertos/puertos-de-la-ficha.js';
import { novedades } from './persistencia/novedades.tablas.js';
import { planillas } from './persistencia/planillas.tablas.js';
import { saldosIniciales } from './persistencia/saldos-iniciales.tablas.js';
import { recibos } from './persistencia/recibos.tablas.js';

/**
 * Lo que se sabe de las planillas y los recibos para cuidar las fichas. La seguridad por alcance (RLS) limita lo que se
 * ve; lo que se escape de ella lo detienen las llaves foráneas y los disparadores de la base (`0011`), que no la usan.
 */
export class UsoDePlanillaDrizzle implements UsoDePlanilla {
  async trabajadorConRecibos(trabajadorId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .where(eq(recibos.trabajadorId, trabajadorId))
      .limit(1);
    return filas.length > 0;
  }

  async trabajadorConSaldoInicial(trabajadorId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: saldosIniciales.id })
      .from(saldosIniciales)
      .where(eq(saldosIniciales.trabajadorId, trabajadorId))
      .limit(1);
    return filas.length > 0;
  }

  async embargoDeUnaRelacionAnterior(trabajadorId: string, relacionVigenteDesde: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select 1
        from planilla.descuentos_programados d
       where d.trabajador_id = ${trabajadorId}::uuid
         and d.clase in ('embargo_alimentos', 'embargo_comun')
         and d.fecha_de_inicio < ${relacionVigenteDesde}::date
         and (d.estado = 'vigente'
              or (d.estado = 'terminado'
                  and exists (select 1 from planilla.planillas p where p.id = d.cubierto_en_planilla_id and p.tipo = 'finiquito')
                  and (d.monto_total is null
                       or d.monto_total > coalesce((
                            select sum(l.monto)
                              from planilla.lineas_de_recibo l
                              join planilla.recibos rc on rc.id = l.recibo_id
                              join planilla.planillas p2 on p2.id = rc.planilla_id
                             where l.descuento_programado_id = d.id and rc.vigente and p2.estado in ('aprobada', 'pagada')), 0))))
       limit 1`);
    return rows.length > 0;
  }

  async condicionConRecibos(condicionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .where(eq(recibos.condicionId, condicionId))
      .limit(1);
    return filas.length > 0;
  }

  async periodoAprobadoDelGrupo(grupoDePagoId: string, fecha: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: planillas.id })
      .from(planillas)
      .where(
        and(
          eq(planillas.grupoDePagoId, grupoDePagoId),
          inArray(planillas.estado, ['aprobada', 'pagada']),
          lte(planillas.desde, fecha),
          gte(planillas.hasta, fecha),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async finiquitoPagadoDe(relacionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.relacionId, relacionId),
          eq(recibos.vigente, true),
          eq(planillas.tipo, 'finiquito'),
          inArray(planillas.estado, ['aprobada', 'pagada']),
          inArray(recibos.estadoDePago, ['pagado', 'sin_pago']),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async finiquitoVigenteDe(relacionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.relacionId, relacionId),
          eq(recibos.vigente, true),
          eq(planillas.tipo, 'finiquito'),
          ne(planillas.estado, 'anulada'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async trabajadoresConNovedadesDespuesDe(trabajadorIds: string[], fecha: string): Promise<string[]> {
    if (trabajadorIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .selectDistinct({ trabajadorId: novedades.trabajadorId })
      .from(novedades)
      .where(
        and(
          inArray(novedades.trabajadorId, trabajadorIds),
          eq(novedades.estado, 'vigente'),
          gt(novedades.fecha, fecha),
        ),
      );
    return filas.map(({ trabajadorId }) => trabajadorId);
  }

  async planillaPosterior(trabajadorId: string, fecha: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .where(and(eq(recibos.trabajadorId, trabajadorId), eq(recibos.vigente, true), gt(recibos.periodoHasta, fecha)))
      .limit(1);
    return filas.length > 0;
  }
}
