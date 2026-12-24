import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  RepositorioDeResoluciones,
  ResolucionRegistrada,
  UbicacionDeOrden,
} from '../../aplicacion/puertos/puertos-de-embargos.js';
import { ordenesDeLaResolucion, resolucionesDeEmbargos } from './resoluciones-de-embargos.tablas.js';

type Fila = typeof resolucionesDeEmbargos.$inferSelect;

const aResolucion = (fila: Fila, otrasOrdenes: ResolucionRegistrada['otrasOrdenes']): ResolucionRegistrada => ({
  id: fila.id,
  descuentoId: fila.descuentoId,
  tipo: fila.tipo,
  numero: fila.numero,
  fecha: fila.fecha,
  recibidaEl: fila.recibidaEl,
  recibidaPor: fila.recibidaPor,
  dejaDeRetenerDesde: fila.dejaDeRetenerDesde,
  destinoDeLoRetenido: fila.destinoDeLoRetenido,
  firmeza: fila.firmeza,
  montoAlcanzado: fila.montoAlcanzado,
  notas: fila.notas,
  anulada: fila.anuladaEn !== null,
  otrasOrdenes,
});

export class RepositorioDeResolucionesDrizzle implements RepositorioDeResoluciones {
  /** La primera ubicación es la de la ficha; las demás, las otras órdenes que nombra, en el mismo orden. */
  async agregar(resolucion: ResolucionRegistrada, ubicaciones: readonly UbicacionDeOrden[]): Promise<void> {
    const [propia, ...otras] = ubicaciones;
    const { otrasOrdenes, anulada: _anulada, descuentoId: _descuentoId, numero, ...datos } = resolucion;
    await transaccionEnCurso()
      .insert(resolucionesDeEmbargos)
      .values({ ...datos, ...propia!, numero, sinNumero: numero === null });
    if (otras.length === 0) return;
    await transaccionEnCurso()
      .insert(ordenesDeLaResolucion)
      .values(
        otras.map((ubicacion, i) => ({
          ...ubicacion,
          resolucionId: resolucion.id,
          favorecida: otrasOrdenes[i]!.favorecida,
        })),
      );
  }

  async bloquear(resolucionId: string): Promise<ResolucionRegistrada | null> {
    await transaccionEnCurso()
      .select({ id: resolucionesDeEmbargos.id })
      .from(resolucionesDeEmbargos)
      .where(eq(resolucionesDeEmbargos.id, resolucionId))
      .for('update');
    return this.obtener(resolucionId);
  }

  async obtener(resolucionId: string): Promise<ResolucionRegistrada | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(resolucionesDeEmbargos)
      .where(eq(resolucionesDeEmbargos.id, resolucionId));
    if (!fila) return null;
    const otras = await transaccionEnCurso()
      .select({ descuentoId: ordenesDeLaResolucion.descuentoId, favorecida: ordenesDeLaResolucion.favorecida })
      .from(ordenesDeLaResolucion)
      .where(eq(ordenesDeLaResolucion.resolucionId, resolucionId));
    return aResolucion(fila, otras);
  }

  async deLaOrden(descuentoId: string): Promise<ResolucionRegistrada[]> {
    const nombrada = transaccionEnCurso()
      .select({ id: ordenesDeLaResolucion.resolucionId })
      .from(ordenesDeLaResolucion)
      .where(eq(ordenesDeLaResolucion.descuentoId, descuentoId));
    const filas = await transaccionEnCurso()
      .select({ id: resolucionesDeEmbargos.id })
      .from(resolucionesDeEmbargos)
      .where(
        and(
          isNull(resolucionesDeEmbargos.anuladaEn),
          or(eq(resolucionesDeEmbargos.descuentoId, descuentoId), inArray(resolucionesDeEmbargos.id, nombrada)),
        ),
      )
      .orderBy(desc(resolucionesDeEmbargos.recibidaEl), desc(resolucionesDeEmbargos.creadoEn));
    const resoluciones: ResolucionRegistrada[] = [];
    for (const { id } of filas) resoluciones.push((await this.obtener(id))!);
    return resoluciones;
  }

  async anular(resolucionId: string, motivo: string): Promise<void> {
    await transaccionEnCurso()
      .update(resolucionesDeEmbargos)
      .set({ anuladaEn: sql`now()`, motivoDeAnulacion: motivo })
      .where(eq(resolucionesDeEmbargos.id, resolucionId));
  }
}
