import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeGoces, CruceDelGoce } from '../../aplicacion/puertos/puertos-de-vacaciones.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import { lista, type Fila } from './pendientes-para-finiquito.js';

export class ConsultasDeGocesDrizzle implements ConsultasDeGoces {
  async cruces(trabajadorId: string, { desde, hasta }: Periodo): Promise<CruceDelGoce[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select fecha::text as fecha, tipo from planilla.cruces_del_goce(${trabajadorId}::uuid, ${desde}::date, ${hasta}::date)`,
    );
    return rows.map((fila) => ({ fecha: String(fila['fecha']), tipo: String(fila['tipo']) }));
  }

  async finiquitado(trabajadorId: string, fecha: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select 1 from planilla.con_finiquito_aprobado(${lista([trabajadorId], 'uuid')}, ${fecha}::date)`,
    );
    return rows.length > 0;
  }
}

/** Los goces registrados de unas personas, de toda la empresa (`planilla.goces_de_las_personas`). */
export async function leerGoces(trabajadorIds: readonly string[]): Promise<Fila[]> {
  if (trabajadorIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<Fila>(
    sql`select trabajador_id, primer_dia::text as primer_dia, ultimo_dia::text as ultimo_dia, dias_habiles::text as dias_habiles, pago
          from planilla.goces_de_las_personas(${lista(trabajadorIds, 'uuid')}, date '1900-01-01', date '9999-12-31')`,
  );
  return rows;
}
