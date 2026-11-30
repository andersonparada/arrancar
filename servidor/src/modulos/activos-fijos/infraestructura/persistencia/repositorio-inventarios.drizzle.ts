import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NuevoSobrante, RepositorioInventarios } from '../../aplicacion/puertos/repositorio-inventarios.js';
import type { Inventario } from '../../dominio/inventario.js';
import type { AutorDelConteo, LineaDeInventario } from '../../dominio/linea-de-inventario.js';
import { enTandas } from './en-tandas.js';
import { inventarioLineas } from './inventario-lineas.tablas.js';
import { inventarioSobrantes } from './inventario-sobrantes.tablas.js';
import { mapeadorDeInventario, mapeadorDeLinea } from './inventario.mapeador.js';
import { inventarios } from './inventarios.tablas.js';

const SIN_LOCALIDAD = '00000000-0000-0000-0000-000000000000';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioInventariosDrizzle implements RepositorioInventarios {
  async agregar(inventario: Inventario, lineas: readonly LineaDeInventario[]): Promise<void> {
    const { empresaId } = inventario.instantanea();
    await transaccionEnCurso().insert(inventarios).values(mapeadorDeInventario.aFila(inventario));
    for (const tanda of enTandas(lineas, 500))
      await transaccionEnCurso()
        .insert(inventarioLineas)
        .values(tanda.map((linea) => mapeadorDeLinea.aFila(linea, empresaId.valor)));
  }

  async buscarBloqueando(id: string): Promise<Inventario | null> {
    const [fila] = await transaccionEnCurso().select().from(inventarios).where(eq(inventarios.id, id)).for('update');
    return fila ? mapeadorDeInventario.aEntidad(fila) : null;
  }

  async buscarParaContar(id: string): Promise<Inventario | null> {
    const [fila] = await transaccionEnCurso().select().from(inventarios).where(eq(inventarios.id, id)).for('share');
    return fila ? mapeadorDeInventario.aEntidad(fila) : null;
  }

  async guardar(inventario: Inventario): Promise<void> {
    const { id, empresaId: _empresaId, ...datos } = mapeadorDeInventario.aFila(inventario);
    await transaccionEnCurso().update(inventarios).set(datos).where(eq(inventarios.id, id!));
  }

  async numeroEnCurso(localidadId: string | null): Promise<number | null> {
    const [fila] = await transaccionEnCurso()
      .select({ numero: inventarios.numero })
      .from(inventarios)
      .where(
        and(
          eq(inventarios.estado, 'en_curso'),
          sql`coalesce(${inventarios.localidadId}, ${SIN_LOCALIDAD}::uuid) = ${localidadId ?? SIN_LOCALIDAD}::uuid`,
        ),
      )
      .limit(1);
    return fila?.numero ?? null;
  }

  async linea(inventarioId: string, activoId: string): Promise<LineaDeInventario | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(inventarioLineas)
      .where(and(eq(inventarioLineas.inventarioId, inventarioId), eq(inventarioLineas.activoId, activoId)))
      .for('update');
    return fila ? mapeadorDeLinea.aLinea(fila) : null;
  }

  async guardarLinea(linea: LineaDeInventario): Promise<void> {
    const { inventarioId, activoId, ...datos } = linea;
    await transaccionEnCurso()
      .update(inventarioLineas)
      .set(datos)
      .where(and(eq(inventarioLineas.inventarioId, inventarioId), eq(inventarioLineas.activoId, activoId)));
  }

  async dejarPendientesComoNoEncontrados(inventarioId: string, autor: AutorDelConteo): Promise<number> {
    const filas = await transaccionEnCurso()
      .update(inventarioLineas)
      .set({ resultado: 'no_encontrado', contadoEn: autor.ahora, contadoPor: autor.usuarioId })
      .where(and(eq(inventarioLineas.inventarioId, inventarioId), eq(inventarioLineas.resultado, 'pendiente')))
      .returning({ activoId: inventarioLineas.activoId });
    return filas.length;
  }

  async contarPendientes(inventarioId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: sql<number>`count(*)::int` })
      .from(inventarioLineas)
      .where(and(eq(inventarioLineas.inventarioId, inventarioId), eq(inventarioLineas.resultado, 'pendiente')));
    return fila?.cantidad ?? 0;
  }

  async agregarSobrantes(sobrantes: readonly NuevoSobrante[]): Promise<string[]> {
    const ids: string[] = [];
    for (const tanda of enTandas(sobrantes)) {
      const filas = await transaccionEnCurso()
        .insert(inventarioSobrantes)
        .values(tanda)
        .returning({ id: inventarioSobrantes.id });
      ids.push(...filas.map((fila) => fila.id));
    }
    return ids;
  }
}
