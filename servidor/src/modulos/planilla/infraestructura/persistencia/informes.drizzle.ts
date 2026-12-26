import { desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { UbicacionDeOrden } from '../../aplicacion/puertos/puertos-de-embargos.js';
import type { InformeAlJuzgado, RepositorioDeInformes } from '../../aplicacion/puertos/puertos-de-informes.js';
import { informesAlJuzgado } from './informes-al-juzgado.tablas.js';

const columnas = {
  id: informesAlJuzgado.id,
  descuentoId: informesAlJuzgado.descuentoId,
  planillaId: informesAlJuzgado.planillaId,
  asunto: informesAlJuzgado.asunto,
  fecha: informesAlJuzgado.fecha,
  medio: informesAlJuzgado.medio,
  acuse: informesAlJuzgado.acuse,
  notas: informesAlJuzgado.notas,
  estado: informesAlJuzgado.estado,
  fechaDeAnulacion: informesAlJuzgado.fechaDeAnulacion,
  motivoDeAnulacion: informesAlJuzgado.motivoDeAnulacion,
};

export class InformesDrizzle implements RepositorioDeInformes {
  async agregar(informe: InformeAlJuzgado, { empresaId, localidadId, grupoDePagoId }: UbicacionDeOrden): Promise<void> {
    await transaccionEnCurso()
      .insert(informesAlJuzgado)
      .values({ ...informe, empresaId, localidadId, grupoDePagoId });
  }

  async bloquear(informeId: string): Promise<InformeAlJuzgado | null> {
    const [fila] = await transaccionEnCurso()
      .select(columnas)
      .from(informesAlJuzgado)
      .where(eq(informesAlJuzgado.id, informeId))
      .for('update');
    return fila ?? null;
  }

  deLaOrden(descuentoId: string): Promise<InformeAlJuzgado[]> {
    return transaccionEnCurso()
      .select(columnas)
      .from(informesAlJuzgado)
      .where(eq(informesAlJuzgado.descuentoId, descuentoId))
      .orderBy(desc(informesAlJuzgado.fecha), desc(informesAlJuzgado.creadoEn));
  }

  async anotarAcuse(informeId: string, acuse: string): Promise<void> {
    await transaccionEnCurso().update(informesAlJuzgado).set({ acuse }).where(eq(informesAlJuzgado.id, informeId));
  }

  async anular(informeId: string, { fecha, motivo }: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(informesAlJuzgado)
      .set({ estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo })
      .where(eq(informesAlJuzgado.id, informeId));
  }

  async estaEnLaPlanilla(descuentoId: string, planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ esta: boolean }>(sql`
      select exists (
        select 1 from planilla.lineas_de_recibo l
          join planilla.recibos r on r.id = l.recibo_id and r.vigente
          join planilla.planillas p on p.id = r.planilla_id and p.estado in ('aprobada', 'pagada')
         where l.descuento_programado_id = ${descuentoId} and p.id = ${planillaId}) as esta`);
    return rows[0]!.esta;
  }
}
