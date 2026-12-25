import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TrabajoEnDescansoAnotado } from '../../aplicacion/puertos/puertos-de-novedades.js';
import { CLASE_EN_DESCANSO } from '../../dominio/datos-de-novedad.js';

/** Si el trabajo de esa persona en esa fecha ya está en un día de cuadrilla vigente o escrito a mano en «Novedades». */
export async function trabajoEnDescansoAnotado(trabajadorId: string, fecha: string): Promise<TrabajoEnDescansoAnotado> {
  const { rows } = await transaccionEnCurso().execute<{ en_el_dia: boolean; en_novedades: boolean }>(sql`
    select exists (select 1 from planilla.revisiones_del_dia v
                     join planilla.dias_de_cuadrilla d on d.id = v.dia_id and d.estado = 'vigente'
                    where v.trabajador_id = ${trabajadorId}::uuid and d.fecha = ${fecha}::date and v.vigente
                      and v.causa = 'descanso_o_asueto') as en_el_dia,
           exists (select 1 from planilla.novedades n
                    where n.trabajador_id = ${trabajadorId}::uuid and n.fecha = ${fecha}::date and n.estado = 'vigente'
                      and n.origen = 'manual' and n.clase = ${CLASE_EN_DESCANSO}) as en_novedades`);
  return { enElDia: rows[0]?.en_el_dia === true, enNovedades: rows[0]?.en_novedades === true };
}
