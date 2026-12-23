import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeAplicaciones } from '../../aplicacion/puertos/aplicaciones.js';
import type { Aplicacion, AplicacionId } from '../../dominio/aplicacion.js';
import { mapeadorDeAplicacion } from './aplicacion.mapeador.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { recalculosDeInsumos } from './recalculos-de-insumos.tablas.js';
import { renglonesDeAplicacion } from './renglones-de-aplicacion.tablas.js';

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

  /** Lo del costo propio que sigue en variación: lo que se llevó allí menos lo que volvió al reabrir. */
  async variacionesDe(aplicacionId: string): Promise<Map<string, number>> {
    const { movimientoId, diferencia, tratamiento, documentoDeCostoId } = recalculosDeInsumos;
    const filas = await transaccionEnCurso()
      .select({ movimientoId, diferencia, tratamiento })
      .from(recalculosDeInsumos)
      .where(
        and(
          eq(recalculosDeInsumos.aplicacionId, aplicacionId),
          inArray(tratamiento, ['a_variacion', 'desde_variacion']),
          isNull(documentoDeCostoId),
        ),
      );
    const porMovimiento = new Map<string, number>();
    for (const fila of filas) {
      const signo = fila.tratamiento === 'a_variacion' ? 1 : -1;
      porMovimiento.set(
        fila.movimientoId,
        (porMovimiento.get(fila.movimientoId) ?? 0) + signo * aCentavos(fila.diferencia),
      );
    }
    return porMovimiento;
  }
}
