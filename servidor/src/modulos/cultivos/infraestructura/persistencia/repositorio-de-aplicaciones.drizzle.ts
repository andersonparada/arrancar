import { and, asc, eq, isNull, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeAplicaciones } from '../../aplicacion/puertos/aplicaciones.js';
import type { Aplicacion, AplicacionId } from '../../dominio/aplicacion.js';
import { mapeadorDeAplicacion } from './aplicacion.mapeador.js';
import { ajustesDeDivision } from './ajustes-de-division.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { recalculosDeInsumos } from './recalculos-de-insumos.tablas.js';
import { renglonesDeAplicacion } from './renglones-de-aplicacion.tablas.js';

const compensaciones = alias(ajustesDeDivision, 'compensaciones');

/** Las tablas tienen seguridad por empresa, localidad y bodega (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeAplicacionesDrizzle implements RepositorioDeAplicaciones {
  async buscarBloqueando(id: AplicacionId): Promise<Aplicacion | null> {
    const bd = transaccionEnCurso();
    const [fila] = await bd.select().from(aplicaciones).where(eq(aplicaciones.id, id.valor)).for('update');
    if (!fila) return null;
    const renglones = await bd
      .select()
      .from(renglonesDeAplicacion)
      .where(eq(renglonesDeAplicacion.aplicacionId, fila.id))
      .orderBy(asc(renglonesDeAplicacion.creadoEn), asc(renglonesDeAplicacion.id));
    return mapeadorDeAplicacion.aEntidad(fila, renglones);
  }

  async agregar(aplicacion: Aplicacion): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.insert(aplicaciones).values(mapeadorDeAplicacion.aFila(aplicacion));
    await bd.insert(renglonesDeAplicacion).values(mapeadorDeAplicacion.renglonesAFilas(aplicacion));
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(aplicacion: Aplicacion): Promise<void> {
    const { id, estado, anulacion } = aplicacion.instantanea();
    await transaccionEnCurso()
      .update(aplicaciones)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(aplicaciones.id, id.valor));
  }

  async variacionesDe(aplicacionId: string): Promise<Map<string, number>> {
    const filas = await transaccionEnCurso()
      .select({ movimientoId: recalculosDeInsumos.movimientoId, diferencia: recalculosDeInsumos.diferencia })
      .from(recalculosDeInsumos)
      .where(
        and(eq(recalculosDeInsumos.aplicacionId, aplicacionId), eq(recalculosDeInsumos.tratamiento, 'a_variacion')),
      );
    const porMovimiento = new Map<string, number>();
    for (const { movimientoId, diferencia } of filas)
      porMovimiento.set(movimientoId, (porMovimiento.get(movimientoId) ?? 0) + aCentavos(diferencia));
    return porMovimiento;
  }

  async tieneRecalculoRepartido(aplicacionId: string): Promise<boolean> {
    const bd = transaccionEnCurso();
    const compensado = bd
      .select({ id: compensaciones.id })
      .from(compensaciones)
      .where(eq(compensaciones.restituyeAId, ajustesDeDivision.id));
    const [fila] = await bd
      .select({ id: ajustesDeDivision.id })
      .from(ajustesDeDivision)
      .innerJoin(recalculosDeInsumos, eq(ajustesDeDivision.recalculoId, recalculosDeInsumos.id))
      .where(
        and(
          eq(recalculosDeInsumos.aplicacionId, aplicacionId),
          eq(recalculosDeInsumos.tratamiento, 'a_variacion'),
          eq(ajustesDeDivision.tratamiento, 'desde_variacion'),
          isNull(ajustesDeDivision.restituyeAId),
          notExists(compensado),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }
}
