import { sql, type SQL } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ReintegroSinFecha,
  RetencionesDeLaPlanilla,
} from '../../aplicacion/puertos/puertos-de-retenciones-de-la-planilla.js';

const PARA_TERCEROS = sql.raw(
  "('embargo_alimentos', 'embargo_comun', 'cuota_sindical', 'prestamo_de_tercero', 'otro_voluntario')",
);

/** Las líneas de la planilla con el descuento del que retienen o el que reintegran. */
const lineasDe = (planillaId: string): SQL => sql`
  select l.id, l.descuento_programado_id as retenido, a.descuento_id as devuelto
    from planilla.recibos rc
    join planilla.lineas_de_recibo l on l.recibo_id = rc.id
    left join planilla.abonos_y_reintegros a
      on a.novedad_id = l.novedad_id and a.tipo = 'reintegro' and a.estado <> 'anulado'
   where rc.planilla_id = ${planillaId}`;

export class RetencionesDeLaPlanillaDrizzle implements RetencionesDeLaPlanilla {
  async bloquear(planillaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`
      with suyas as (${lineasDe(planillaId)})
      select planilla.bloquear_retenciones(
        array(select devuelto from suyas where devuelto is not null),
        array(select id from suyas where retenido is not null))`);
  }

  async paraAnular(planillaId: string): Promise<{ fechaMinima: string | null; laLimita: boolean }> {
    const { rows } = await transaccionEnCurso().execute<{ minima: string | null; la_limita: boolean }>(sql`
      with suyas as (${lineasDe(planillaId)}), medida as (
        select planilla.fecha_minima_para_anular_planilla(${planillaId}) as dia
      )
      select m.dia::text as minima,
             coalesce(m.dia > p.fecha_de_devengo, true)
             and exists (select 1 from suyas s
                           join planilla.descuentos_programados d on d.id = coalesce(s.retenido, s.devuelto)
                          where d.clase in ${PARA_TERCEROS}) as la_limita
        from medida m join planilla.planillas p on p.id = ${planillaId}`);
    return { fechaMinima: rows[0]!.minima, laLimita: rows[0]!.la_limita };
  }

  async reintegrosSinFecha(planillaId: string): Promise<ReintegroSinFecha[]> {
    const { rows } = await transaccionEnCurso().execute<ReintegroSinFecha & Record<string, unknown>>(sql`
      select t.nombre_mostrar as "trabajadorNombre",
             d.clase in ('embargo_alimentos', 'embargo_comun') as "esEmbargo"
        from planilla.reintegros_sin_fecha_posible(${planillaId}) as s(id)
        join planilla.descuentos_programados d on d.id = s.id
        join planilla.trabajadores w on w.id = d.trabajador_id
        join terceros.terceros t on t.id = w.tercero_id
       order by 1`);
    return rows;
  }

  async devolucionesPorMedirOtraVez(planillaId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
      select distinct x.id
        from planilla.recibos rc
        join planilla.lineas_de_recibo l on l.recibo_id = rc.id
        join planilla.abonos_y_reintegros a
          on a.novedad_id = l.novedad_id and a.tipo = 'reintegro' and a.estado = 'vigente'
        join planilla.autorizaciones_de_embargos x on x.id = a.autorizacion_id and x.tipo = 'devolver_de_mas'
       where rc.planilla_id = ${planillaId} and rc.vigente and exists (
         select 1 from planilla.resoluciones_de_embargos r
          where r.descuento_id = a.descuento_id and r.anulada_en is null and r.creado_en > x.resuelta_en)`);
    return rows.map(({ id }) => id);
  }

  async noCabeEnSuPlanilla(descuentoId: string, montoCentavos: number): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ no_cabe: boolean }>(sql`
      select exists (select 1 from planilla.planillas p
          join planilla.descuentos_programados d on d.grupo_de_pago_id = p.grupo_de_pago_id
         where d.id = ${descuentoId} and d.clase in ${PARA_TERCEROS} and p.estado in ('borrador', 'calculada')
           and planilla.menor_sin_entregar_desde(d.id, p.fecha_de_devengo, p.id) < ${deCentavos(montoCentavos)}::numeric
      ) as no_cabe`);
    return rows[0]!.no_cabe;
  }
}
