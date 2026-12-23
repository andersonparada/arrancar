import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturaDelArbolDeSuperficie } from '../../aplicacion/puertos/superficie-cultivable.js';
import type { NodoDeSuperficie } from '../../dominio/superficie-cultivable.js';

type FilaDeNodo = {
  id: string;
  madre_id: string | null;
  nombre: string;
  util: string | null;
  total: string | null;
  uso: string | null;
};

/** El árbol de una finca en una sola consulta; la seguridad por empresa y por localidad limita lo que se ve. */
export class ArbolDeSuperficieDrizzle implements LecturaDelArbolDeSuperficie {
  async enFecha(localidadId: string, fecha: string): Promise<NodoDeSuperficie[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeNodo>(sql`
      select p.id, p.parcela_madre_id as madre_id, p.nombre, u.uso,
             round(m.superficie_util_m2 * 100)::bigint::text as util,
             round(m.superficie_total_m2 * 100)::bigint::text as total
        from parcelas.parcelas p
        left join lateral (
          select superficie_util_m2, superficie_total_m2 from parcelas.mediciones
           where parcela_id = p.id and estado = 'vigente' and vigente_desde <= ${fecha}::date
           order by vigente_desde desc limit 1) m on true
        left join parcelas.usos u on u.parcela_id = p.id and u.desde <= ${fecha}::date
                                 and (u.hasta is null or u.hasta >= ${fecha}::date)
       where p.activo and p.localidad_id = ${localidadId}::uuid
       order by p.codigo`);
    return rows.map((fila) => ({
      id: fila.id,
      madreId: fila.madre_id,
      nombre: fila.nombre,
      utilCentesimas: fila.util === null ? null : Number(fila.util),
      totalCentesimas: fila.total === null ? null : Number(fila.total),
      uso: fila.uso,
    }));
  }
}
