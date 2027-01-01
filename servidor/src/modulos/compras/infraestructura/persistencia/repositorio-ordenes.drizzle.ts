import { and, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { CierreDeLineas, RepositorioOrdenes } from '../../aplicacion/puertos/repositorio-ordenes.js';
import type { LineaDeOrden } from '../../dominio/linea-de-orden.js';
import type { ReferenciasDeRecepciones } from '../../dominio/lo-recibido.js';
import type { Orden } from '../../dominio/orden.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { facturasDeOrdenes } from './facturas.tablas.js';
import { mapeadorDeLinea } from './linea.mapeador.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { mapeadorDeOrden } from './orden.mapeador.js';
import { ordenes } from './ordenes.tablas.js';
import { lineasDeRecepciones, recepciones } from './recepciones.tablas.js';
import { versionesDeOrdenes } from './versiones.tablas.js';

/** Toda liga, también la soltada: su línea de orden ya no se quita. Vigente, solo con el documento vigente. */
async function ligasDeLaOrden(ordenId: string) {
  const filas = await transaccionEnCurso()
    .select({ lineaId: facturasDeOrdenes.lineaDeOrdenId, liga: facturasDeOrdenes.vigente, estado: documentos.estado })
    .from(facturasDeOrdenes)
    .innerJoin(documentos, eq(documentos.id, facturasDeOrdenes.documentoDeCompraId))
    .where(eq(facturasDeOrdenes.ordenId, ordenId));
  return filas.map(({ lineaId, liga, estado }) => ({ lineaId, vigente: liga && estado === 'vigente' }));
}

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

  async referenciasDeRecepciones(ordenId: string): Promise<ReferenciasDeRecepciones> {
    const filas = await transaccionEnCurso()
      .select({ lineaId: lineasDeRecepciones.lineaDeOrdenId, estado: recepciones.estado })
      .from(lineasDeRecepciones)
      .innerJoin(recepciones, eq(recepciones.id, lineasDeRecepciones.recepcionId))
      .where(eq(recepciones.ordenId, ordenId));
    const ligas = await ligasDeLaOrden(ordenId);
    return {
      lineas: new Set([...filas, ...ligas].map((fila) => fila.lineaId)),
      vigentes: filas.some((fila) => fila.estado === 'vigente'),
      facturadas: new Set(ligas.filter((l) => l.vigente).map((l) => l.lineaId)),
      conFacturas: ligas.some((l) => l.vigente),
    };
  }

  async cerrarLineas({ ordenId, motivo, lineas }: CierreDeLineas): Promise<void> {
    for (const { lineaId, cantidadCerrada } of lineas) {
      await transaccionEnCurso()
        .update(lineasDeOrdenes)
        .set({ cantidadCerrada, motivoDeCierre: motivo })
        .where(and(eq(lineasDeOrdenes.ordenId, ordenId), eq(lineasDeOrdenes.id, lineaId)));
    }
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
