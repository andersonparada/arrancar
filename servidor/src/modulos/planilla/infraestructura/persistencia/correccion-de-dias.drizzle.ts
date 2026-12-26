import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-correccion-de-dias.js';
import type { FilaDeTarjeta } from '../../aplicacion/puertos/puertos-de-dias.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { asistenciasDelDia, diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { detalleDelDia } from './detalle-del-dia.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { revisionesDelDia } from './revisiones-y-borradores-del-dia.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

type FilaDePago = {
  asistencia_id: string;
  novedad_id: string;
  del_dia: boolean;
  estado: string | null;
  desde: string | null;
  hasta: string | null;
};

const planillaDe = ({ estado, desde, hasta }: FilaDePago) => (estado ? { estado, desde: desde!, hasta: hasta! } : null);

/** Lo que se lee y se cambia al corregir o anular un día. La RLS deja ver el día entero o nada. */
export class CorreccionDeDiasDrizzle implements puertos.CorreccionDeDias {
  async buscar(diaId: string, { paraCambiar } = { paraCambiar: false }): Promise<puertos.DiaGuardado | null> {
    const d = diasDeCuadrilla;
    const tx = transaccionEnCurso();
    // Aparte: drizzle escribe `for update of` con el esquema y PostgreSQL no lo admite, y sin `of` tomaría la cuadrilla.
    if (paraCambiar) await tx.select({ id: d.id }).from(d).where(eq(d.id, diaId)).for('update');
    const [fila] = await tx
      .select({ dia: d, cuadrilla: cuadrillas.nombre })
      .from(d)
      .innerJoin(cuadrillas, eq(cuadrillas.id, d.cuadrillaId))
      .where(eq(d.id, diaId));
    return fila ? { ...fila.dia, cuadrilla: fila.cuadrilla } : null;
  }

  detalle(diaId: string): Promise<puertos.DetalleDelDia> {
    return detalleDelDia(diaId);
  }

  async personasDelDia(diaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select planilla.personas_del_dia(${diaId}::uuid) as n`,
    );
    return rows[0]!.n;
  }

  async pagos(diaId: string): Promise<puertos.PagoDelDia[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDePago>(sql`
      select asistencia_id, novedad_id, del_dia, estado, desde::text, hasta::text
        from planilla.pagos_del_dia(${diaId}::uuid)`);
    return rows.map((f) => ({
      asistenciaId: f.asistencia_id,
      novedadId: f.novedad_id,
      delDia: f.del_dia,
      planilla: planillaDe(f),
    }));
  }

  async retirar({ asistencias, tarjetas }: { asistencias: string[]; tarjetas: string[] }): Promise<void> {
    const tx = transaccionEnCurso();
    const fuera = { vigente: false };
    if (asistencias.length > 0) {
      await tx.update(revisionesDelDia).set(fuera).where(deLas(revisionesDelDia, asistencias));
      await tx.update(renglonesDelDia).set(fuera).where(deLas(renglonesDelDia, asistencias));
      await tx.update(asistenciasDelDia).set(fuera).where(inArray(asistenciasDelDia.id, asistencias));
    }
    if (tarjetas.length > 0) await tx.update(tarjetasDelDia).set(fuera).where(inArray(tarjetasDelDia.id, tarjetas));
  }

  async anularNovedades(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const anuladas = await transaccionEnCurso()
      .update(novedades)
      .set({ estado: 'anulada' })
      .where(and(inArray(novedades.id, ids), isNull(novedades.planillaId)))
      .returning({ id: novedades.id });
    return anuladas.length;
  }

  async cambiarTarjeta({ id, orden, modoDeCantidad, totalDelGrupo, generalElegido }: FilaDeTarjeta): Promise<void> {
    await transaccionEnCurso()
      .update(tarjetasDelDia)
      .set({ orden, modoDeCantidad, totalDelGrupo, generalElegido })
      .where(eq(tarjetasDelDia.id, id));
  }

  async avanzar(dia: puertos.DiaGuardado): Promise<void> {
    const { id, version, nadieTrabajo, sinCambiosDeAsistencia, horasDelDiaCorto } = dia;
    await transaccionEnCurso()
      .update(diasDeCuadrilla)
      .set({ version: version + 1, nadieTrabajo, sinCambiosDeAsistencia, horasDelDiaCorto })
      .where(eq(diasDeCuadrilla.id, id));
  }

  async anular(
    { id, version }: puertos.DiaGuardado,
    { usuarioId, motivo }: { usuarioId: string; motivo: string },
  ): Promise<void> {
    await transaccionEnCurso()
      .update(diasDeCuadrilla)
      .set({
        estado: 'anulado',
        version: version + 1,
        anuladoEn: new Date(),
        anuladoPor: usuarioId,
        motivoDeAnulacion: motivo,
      })
      .where(eq(diasDeCuadrilla.id, id));
  }
}

/** Lo vigente de esas asistencias. */
function deLas(tabla: typeof revisionesDelDia | typeof renglonesDelDia, asistencias: string[]) {
  return and(inArray(tabla.asistenciaId, asistencias), eq(tabla.vigente, true));
}
