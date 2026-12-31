import { eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { CierreDeLineas, RepositorioOrdenes } from '../../aplicacion/puertos/repositorio-ordenes.js';
import type { LineaDeOrden } from '../../dominio/linea-de-orden.js';
import type { Orden } from '../../dominio/orden.js';
import { mapeadorDeLinea } from './linea.mapeador.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { mapeadorDeOrden } from './orden.mapeador.js';
import { ordenes } from './ordenes.tablas.js';
import { versionesDeOrdenes } from './versiones.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioOrdenesDrizzle implements RepositorioOrdenes {
  async bloquear(id: string): Promise<Orden | null> {
    const [fila] = await transaccionEnCurso().select().from(ordenes).where(eq(ordenes.id, id)).for('update');
    return fila ? mapeadorDeOrden.aEntidad(fila) : null;
  }

  async agregar(orden: Orden): Promise<void> {
    await transaccionEnCurso().insert(ordenes).values(mapeadorDeOrden.aFila(orden));
  }

  async guardar(orden: Orden): Promise<void> {
    const { id, empresaId: _, ...datos } = mapeadorDeOrden.aFila(orden);
    await transaccionEnCurso().update(ordenes).set(datos).where(eq(ordenes.id, id));
  }

  async eliminar(id: string): Promise<void> {
    await transaccionEnCurso().delete(ordenes).where(eq(ordenes.id, id));
  }

  async reemplazarLineas(ordenId: string, lineas: readonly LineaDeOrden[]): Promise<void> {
    await transaccionEnCurso().delete(lineasDeOrdenes).where(eq(lineasDeOrdenes.ordenId, ordenId));
    await transaccionEnCurso()
      .insert(lineasDeOrdenes)
      .values(
        lineas.map((linea) => ({
          ...mapeadorDeLinea.aFila(ordenId, linea),
          empresaId: deLaTransaccion.empresa(),
        })),
      );
  }

  async cerrarLineas({ ordenId, motivo }: CierreDeLineas): Promise<void> {
    await transaccionEnCurso()
      .update(lineasDeOrdenes)
      .set({ cantidadCerrada: sql`${lineasDeOrdenes.cantidad}`, motivoDeCierre: motivo })
      .where(eq(lineasDeOrdenes.ordenId, ordenId));
  }

  async fotografiar(orden: OrdenDto): Promise<void> {
    await transaccionEnCurso().insert(versionesDeOrdenes).values({
      empresaId: deLaTransaccion.empresa(),
      ordenId: orden.id,
      version: orden.version,
      contenido: orden,
      totalEnQuetzales: orden.totalEnQuetzales!,
    });
  }
}
