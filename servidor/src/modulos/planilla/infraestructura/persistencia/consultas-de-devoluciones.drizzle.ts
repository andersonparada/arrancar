import { and, eq, ne, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeDevoluciones, ReintegroPorFechar } from '../../aplicacion/puertos/puertos-de-embargos.js';
import type { DevolucionAutorizada } from '../../dominio/embargos/devolucion.js';
import { abonosYReintegros } from './abonos-y-reintegros.tablas.js';
import { autorizacionesDeEmbargos } from './autorizaciones-de-embargos.tablas.js';

const autorizadasDonde = async (condicion: ReturnType<typeof eq>): Promise<DevolucionAutorizada[]> => {
  const usado = sql<string>`coalesce((select sum(a.monto) from ${abonosYReintegros} a
    where a.autorizacion_id = ${autorizacionesDeEmbargos.id} and ${ne(sql`a.estado`, 'anulado')}), 0)::text`;
  const filas = await transaccionEnCurso()
    .select({
      id: autorizacionesDeEmbargos.id,
      resueltaPor: autorizacionesDeEmbargos.resueltaPor,
      monto: autorizacionesDeEmbargos.monto,
      usado,
    })
    .from(autorizacionesDeEmbargos)
    .where(
      and(condicion, eq(autorizacionesDeEmbargos.tipo, 'devolver'), eq(autorizacionesDeEmbargos.estado, 'autorizada')),
    );
  return filas.map(({ id, resueltaPor, monto, usado: reintegrado }) => ({
    id,
    resueltaPor,
    disponibleCentavos: aCentavos(monto ?? '0') - aCentavos(reintegrado),
  }));
};

export class ConsultasDeDevolucionesDrizzle implements ConsultasDeDevoluciones {
  async bloquear(descuentoId: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select planilla.bloquear_retenciones(array[${descuentoId}]::uuid[], array[]::uuid[])`,
    );
  }

  autorizadas(descuentoId: string): Promise<DevolucionAutorizada[]> {
    return autorizadasDonde(eq(autorizacionesDeEmbargos.descuentoId, descuentoId));
  }

  async autorizada(autorizacionId: string): Promise<DevolucionAutorizada | null> {
    const [autorizada] = await autorizadasDonde(eq(autorizacionesDeEmbargos.id, autorizacionId));
    return autorizada ?? null;
  }

  async devolvible(descuentoId: string, sinReintegroId: string | null = null): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ monto: string }>(
      sql`select planilla.devolvible_de_embargo(${descuentoId}::uuid, ${sinReintegroId}::uuid)::text as monto`,
    );
    return aCentavos(rows[0]?.monto ?? '0');
  }

  async retenidoPorOtraOrden(descuentoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(sql`
      select exists (
        select 1 from planilla.lineas_de_recibo l
          join planilla.recibos rc on rc.id = l.recibo_id and rc.vigente
          join planilla.planillas p on p.id = rc.planilla_id and p.estado in ('aprobada', 'pagada')
         where l.descuento_programado_id = ${descuentoId}::uuid and l.monto > 0
           and planilla.hubo_otro_embargo(l.id)) as hay`);
    return rows[0]?.hay === true;
  }

  async fechaMinima({ autorizacionId, descuentoId, montoCentavos, sinReintegroId = null }: ReintegroPorFechar) {
    const { rows } = await transaccionEnCurso().execute<{ fecha: string }>(sql`
      select planilla.fecha_minima_de_devolucion(${autorizacionId}::uuid, (
        select coalesce(sum(a.monto), 0) from ${abonosYReintegros} a
         where a.descuento_id = ${descuentoId}::uuid and a.tipo = 'reintegro' and a.estado <> 'anulado'
           and a.id is distinct from ${sinReintegroId}::uuid) + ${deCentavos(montoCentavos)}::numeric)::text as fecha`);
    return rows[0]!.fecha;
  }
}
