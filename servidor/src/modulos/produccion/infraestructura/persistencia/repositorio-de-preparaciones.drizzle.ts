import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDePreparaciones } from '../../aplicacion/puertos/repositorio-de-preparaciones.js';
import type { Preparacion, RenglonDePreparacion } from '../../dominio/preparacion.js';
import { preparaciones, renglonesDePreparacion } from './preparaciones.tablas.js';
import { renglones } from './renglones.tablas.js';

export class RepositorioDePreparacionesDrizzle implements RepositorioDePreparaciones {
  async deLineas(lineaIds: readonly string[]): Promise<Map<string, RenglonDePreparacion[]>> {
    const porLinea = new Map<string, RenglonDePreparacion[]>();
    if (lineaIds.length === 0) return porLinea;
    const filas = await transaccionEnCurso()
      .select({
        lineaId: preparaciones.lineaDeVentaId,
        renglonId: renglonesDePreparacion.renglonId,
        nombre: renglones.nombre,
        articuloId: renglonesDePreparacion.articuloId,
        unidadId: renglonesDePreparacion.unidadId,
        cantidad: renglonesDePreparacion.cantidad,
      })
      .from(preparaciones)
      .innerJoin(renglonesDePreparacion, eq(renglonesDePreparacion.preparacionId, preparaciones.id))
      .innerJoin(renglones, eq(renglones.id, renglonesDePreparacion.renglonId))
      .where(and(eq(preparaciones.vigente, true), inArray(preparaciones.lineaDeVentaId, [...lineaIds])))
      .orderBy(asc(renglones.orden));
    for (const { lineaId, ...renglon } of filas) porLinea.set(lineaId, [...(porLinea.get(lineaId) ?? []), renglon]);
    return porLinea;
  }

  async agregar({ renglones: lista, ...preparacion }: Preparacion, empresaId: string): Promise<void> {
    const transaccion = transaccionEnCurso();
    const [creada] = await transaccion
      .insert(preparaciones)
      .values({ ...preparacion, empresaId })
      .returning({ id: preparaciones.id });
    await transaccion
      .insert(renglonesDePreparacion)
      .values(lista.map(({ nombre: _n, ...renglon }) => ({ ...renglon, preparacionId: creada!.id, empresaId })));
  }

  async cerrarDeLaVenta(ventaId: string): Promise<number> {
    const cerradas = await transaccionEnCurso()
      .update(preparaciones)
      .set({ vigente: false })
      .where(and(eq(preparaciones.ventaId, ventaId), eq(preparaciones.vigente, true)))
      .returning({ id: preparaciones.id });
    return cerradas.length;
  }
}
