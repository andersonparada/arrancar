import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-atencion.js';
import { asistenciasGuardadas } from './asistencias-guardadas.drizzle.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

/** Los renglones vigentes de un día vigente que esperan el precio de la forma, desde una fecha. */
const esperanElPrecio = (formaDeLaborId: string, desde: string) =>
  and(
    eq(renglonesDelDia.vigente, true),
    eq(renglonesDelDia.precioPendiente, true),
    eq(renglonesDelDia.usaJornalDeLaPersona, false),
    eq(tarjetasDelDia.formaDeLaborId, formaDeLaborId),
    eq(diasDeCuadrilla.estado, 'vigente'),
    gte(diasDeCuadrilla.fecha, desde),
  );

export class PendientesDePrecioDrizzle implements puertos.PendientesDePrecio {
  visibles(formaDeLaborId: string, desde: string): Promise<puertos.PendienteDePrecio[]> {
    const r = renglonesDelDia;
    const d = diasDeCuadrilla;
    return transaccionEnCurso()
      .select({
        diaId: r.diaId,
        asistenciaId: r.asistenciaId,
        trabajadorId: r.trabajadorId,
        localidadId: r.localidadId,
        fecha: d.fecha,
      })
      .from(r)
      .innerJoin(tarjetasDelDia, eq(tarjetasDelDia.id, r.tarjetaId))
      .innerJoin(d, eq(d.id, r.diaId))
      .where(esperanElPrecio(formaDeLaborId, desde));
  }

  async contar(formaDeLaborId: string, desde: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select planilla.renglones_sin_precio(${formaDeLaborId}::uuid, ${desde}::date) as n`,
    );
    return rows[0]!.n;
  }

  async tomarDias(diaIds: string[]): Promise<void> {
    if (diaIds.length === 0) return;
    const d = diasDeCuadrilla;
    await transaccionEnCurso()
      .select({ id: d.id })
      .from(d)
      .where(inArray(d.id, [...new Set(diaIds)]))
      .orderBy(asc(d.id))
      .for('update');
  }

  asistencias(asistenciaIds: string[]): Promise<puertos.AsistenciaPorCompletar[]> {
    return asistenciasGuardadas(asistenciaIds);
  }

  async completar(lista: puertos.RenglonResuelto[]): Promise<void> {
    const tx = transaccionEnCurso();
    for (const { id, precio, precioDeLaborId, novedadId } of lista) {
      await tx
        .update(renglonesDelDia)
        .set({ precio, precioDeLaborId, precioPendiente: false, novedadId })
        .where(eq(renglonesDelDia.id, id));
    }
  }
}
