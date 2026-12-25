import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeFaltas,
  FaltaPorClasificar,
  FiltroDeFaltas,
} from '../../aplicacion/puertos/puertos-de-faltas.js';

const MAXIMO = 500;

/** Una ausencia cubre desde su fecha tantos días seguidos como su cantidad. */
const SIN_AUSENCIA = sql.raw(`not exists (
  select 1 from planilla.novedades n
   where n.trabajador_id = a.trabajador_id and n.estado = 'vigente' and n.clase = 'ausencia'
     and d.fecha between n.fecha and n.fecha + greatest(ceil(coalesce(n.cantidad, 1))::int, 1) - 1)`);

/** Quien ese día vino con otra cuadrilla no faltó. */
const SIN_DIA_TRABAJADO = sql.raw(`not exists (
  select 1 from planilla.asistencias_del_dia a2
    join planilla.dias_de_cuadrilla d2 on d2.id = a2.dia_id and d2.estado = 'vigente'
   where a2.trabajador_id = a.trabajador_id and a2.vigente and a2.situacion = 'presente' and d2.fecha = d.fecha)`);

function condiciones({ desde, hasta, grupoDePagoId }: FiltroDeFaltas): SQL {
  const partes = [sql`a.vigente and a.situacion in ('falto', 'permiso')`, SIN_AUSENCIA, SIN_DIA_TRABAJADO];
  if (desde) partes.push(sql`d.fecha >= ${desde}::date`);
  if (hasta) partes.push(sql`d.fecha <= ${hasta}::date`);
  if (grupoDePagoId) partes.push(sql`d.grupo_de_pago_id = ${grupoDePagoId}::uuid`);
  return sql.join(partes, sql` and `);
}

export class FaltasPorClasificarDrizzle implements ConsultasDeFaltas {
  async porClasificar(filtro: FiltroDeFaltas): Promise<FaltaPorClasificar[]> {
    const resultado = await transaccionEnCurso().execute<FaltaPorClasificar & Record<string, unknown>>(sql`
      select * from (
        select distinct on (d.fecha, a.trabajador_id)
               a.id as "asistenciaId", d.id as "diaId", a.trabajador_id as "trabajadorId",
               te.nombre_mostrar as nombre, t.codigo, d.fecha::text as fecha,
               coalesce(c.nombre, 'Cuadrilla de otra localidad') as cuadrilla, a.situacion
          from planilla.asistencias_del_dia a
          join planilla.dias_de_cuadrilla d on d.id = a.dia_id and d.estado = 'vigente'
          join planilla.trabajadores t on t.id = a.trabajador_id
          join terceros.terceros te on te.id = t.tercero_id
          left join planilla.cuadrillas c on c.id = d.cuadrilla_id
         where ${condiciones(filtro)}
         order by d.fecha, a.trabajador_id, a.id
      ) faltas
      order by fecha, nombre
      limit ${MAXIMO}`);
    return resultado.rows;
  }
}
