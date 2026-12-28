import { and, eq, gte, inArray, isNull, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeDevoluciones,
  LineaPorDevolver,
  UbicacionDeOrden,
} from '../../aplicacion/puertos/puertos-de-embargos.js';
import type { DevolucionAutorizada } from '../../dominio/embargos/devolucion.js';
import { abonosYReintegros } from './abonos-y-reintegros.tablas.js';
import { autorizacionesDeEmbargos } from './autorizaciones-de-embargos.tablas.js';
import { lineasDeDevolucion } from './lineas-de-devolucion.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

const TIPOS = ['devolver', 'devolver_de_mas'] as const;

const autorizadasDonde = async (condicion: ReturnType<typeof eq>): Promise<DevolucionAutorizada[]> => {
  const usado = sql<string>`coalesce((select sum(a.monto) from ${abonosYReintegros} a
    where a.autorizacion_id = ${autorizacionesDeEmbargos}.id and ${ne(sql`a.estado`, 'anulado')}), 0)::text`;
  const filas = await transaccionEnCurso()
    .select({
      id: autorizacionesDeEmbargos.id,
      tipo: autorizacionesDeEmbargos.tipo,
      resueltaPor: autorizacionesDeEmbargos.resueltaPor,
      monto: autorizacionesDeEmbargos.monto,
      usado,
    })
    .from(autorizacionesDeEmbargos)
    .where(
      and(condicion, inArray(autorizacionesDeEmbargos.tipo, TIPOS), eq(autorizacionesDeEmbargos.estado, 'autorizada')),
    );
  return filas.map(({ id, tipo, resueltaPor, monto, usado: reintegrado }) => ({
    id,
    tipo: tipo as DevolucionAutorizada['tipo'],
    resueltaPor,
    montoCentavos: aCentavos(monto ?? '0'),
    disponibleCentavos: aCentavos(monto ?? '0') - aCentavos(reintegrado),
  }));
};

/** La relación ya tiene su finiquito aprobado o pagado: no le queda planilla. */
const liquidada = () =>
  transaccionEnCurso()
    .select({ id: recibos.id })
    .from(recibos)
    .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
    .where(
      and(
        eq(recibos.relacionId, relacionesLaborales.id),
        eq(recibos.vigente, true),
        eq(planillas.tipo, 'finiquito'),
        inArray(planillas.estado, ['aprobada', 'pagada']),
      ),
    );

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

  async devolvibleDe(autorizacionId: string, sinReintegroId: string | null = null): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ monto: string }>(sql`
      select planilla.devolvible_de_autorizacion(${autorizacionId}::uuid, ${sinReintegroId}::uuid)::text as monto`);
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

  async fechaMinima(autorizacionId: string): Promise<string> {
    const { rows } = await transaccionEnCurso().execute<{ fecha: string }>(
      sql`select planilla.fecha_minima_de_devolucion(${autorizacionId}::uuid)::text as fecha`,
    );
    return rows[0]!.fecha;
  }

  async guardarLineas(orden: UbicacionDeOrden, autorizacionId: string, lineas: readonly LineaPorDevolver[]) {
    await transaccionEnCurso()
      .insert(lineasDeDevolucion)
      .values(
        lineas.map(({ lineaDeReciboId, monto, retenido, correcto, rehecho }) => ({
          ...orden,
          autorizacionId,
          lineaDeReciboId,
          monto: deCentavos(monto),
          retenido: deCentavos(retenido),
          correcto: deCentavos(correcto),
          rehecho,
        })),
      );
  }

  async lineasDe(autorizacionId: string): Promise<LineaPorDevolver[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeDevolucion)
      .where(eq(lineasDeDevolucion.autorizacionId, autorizacionId));
    return filas.map(({ lineaDeReciboId, monto, retenido, correcto, rehecho }) => ({
      lineaDeReciboId,
      monto: aCentavos(monto),
      retenido: aCentavos(retenido),
      correcto: aCentavos(correcto),
      rehecho: rehecho ?? {},
    }));
  }

  async trabajaAun(trabajadorId: string, fecha: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: relacionesLaborales.id })
      .from(relacionesLaborales)
      .where(
        and(
          eq(relacionesLaborales.trabajadorId, trabajadorId),
          lte(relacionesLaborales.fechaDeInicio, fecha),
          or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, fecha)),
          notExists(liquidada()),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async ajustarCierre(descuentoId: string): Promise<Record<string, unknown> | null> {
    const { rows } = await transaccionEnCurso().execute<{ antes: Record<string, unknown> | null }>(
      sql`select planilla.ajustar_cierre_por_devolucion(${descuentoId}::uuid) as antes`,
    );
    return rows[0]?.antes ?? null;
  }
}
