import { and, eq, gt, inArray, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { RepositorioDeRecetas } from '../../aplicacion/puertos/repositorio-de-recetas.js';
import type { GrafoDeRecetas } from '../../dominio/circulo.js';
import type { Receta, Version } from '../../dominio/receta.js';
import { productosDeVersion } from './productos.tablas.js';
import { recetas } from './recetas.tablas.js';
import { articulosDeRenglon, renglones } from './renglones.tablas.js';
import { escribirBorrador, versionesDe } from './versiones.drizzle.js';
import { versiones } from './versiones.tablas.js';

/** Lo que de una versión publicada sigue mandando en `desde` o después: la que rige ese día y las posteriores. */
const sigueRigiendo = (desde: string) =>
  sql`${versiones.estado} = 'publicada' and ${versiones.vigenteDesde} >= coalesce(
    (select max(v.vigente_desde) from produccion.versiones v
      where v.receta_id = ${versiones.recetaId} and v.estado = 'publicada' and v.vigente_desde <= ${desde}),
    ${desde}::date)`;

const ingredientesPublicados = () =>
  transaccionEnCurso()
    .selectDistinct({ productoId: recetas.articuloId, ingredienteId: articulosDeRenglon.articuloId })
    .from(recetas)
    .innerJoin(versiones, eq(versiones.recetaId, recetas.id))
    .innerJoin(renglones, eq(renglones.versionId, versiones.id))
    .innerJoin(articulosDeRenglon, eq(articulosDeRenglon.renglonId, renglones.id));

const aReceta = ({
  id,
  articuloId,
  rinde,
  nombre,
  seHace,
  copiadaDeId,
  activa,
}: typeof recetas.$inferSelect): Receta => ({
  ...{ id, articuloId, rinde, nombre, seHace, copiadaDeId, activa },
});

const ingredientesDeVarios = () =>
  transaccionEnCurso()
    .selectDistinct({ productoId: productosDeVersion.articuloId, ingredienteId: articulosDeRenglon.articuloId })
    .from(recetas)
    .innerJoin(versiones, eq(versiones.recetaId, recetas.id))
    .innerJoin(productosDeVersion, eq(productosDeVersion.versionId, versiones.id))
    .innerJoin(renglones, eq(renglones.versionId, versiones.id))
    .innerJoin(articulosDeRenglon, eq(articulosDeRenglon.renglonId, renglones.id));

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeRecetasDrizzle implements RepositorioDeRecetas {
  async bloquearRecetas(): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended('produccion.recetas:' || current_setting('app.empresa_id', true), 0))`,
    );
  }

  async buscar(id: string): Promise<Receta | null> {
    const [fila] = await transaccionEnCurso().select().from(recetas).where(eq(recetas.id, id));
    if (!fila) return null;
    return aReceta(fila);
  }

  versiones(recetaId: string): Promise<Version[]> {
    return versionesDe(recetaId);
  }

  async version(versionId: string): Promise<{ receta: Receta; version: Version } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ recetaId: versiones.recetaId })
      .from(versiones)
      .where(eq(versiones.id, versionId));
    if (!fila) return null;
    const receta = await this.buscar(fila.recetaId);
    const version = (await versionesDe(fila.recetaId)).find((v) => v.id === versionId);
    return receta && version ? { receta, version } : null;
  }

  async nombresDeArticulos(articuloIds: readonly string[]): Promise<Map<string, string>> {
    if (articuloIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: articulos.id, nombre: articulos.nombre })
      .from(articulos)
      .where(and(inArray(articulos.id, [...articuloIds]), eq(articulos.activo, true)));
    return new Map(filas.map((fila) => [fila.id, fila.nombre]));
  }

  async recetasAlVender(articuloIds: readonly string[]): Promise<Receta[]> {
    if (articuloIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(recetas)
      .where(
        and(eq(recetas.activa, true), eq(recetas.seHace, 'al_vender'), inArray(recetas.articuloId, [...articuloIds])),
      );
    return filas.map(aReceta);
  }

  async agregar(receta: Receta, empresaId: string): Promise<void> {
    await transaccionEnCurso()
      .insert(recetas)
      .values({ ...receta, empresaId });
  }

  async guardar({ id, ...datos }: Receta): Promise<void> {
    await transaccionEnCurso().update(recetas).set(datos).where(eq(recetas.id, id));
  }

  async eliminar(id: string): Promise<void> {
    await transaccionEnCurso().delete(recetas).where(eq(recetas.id, id));
  }

  guardarBorrador(version: Version, empresaId: string): Promise<void> {
    return escribirBorrador(version, empresaId);
  }

  async publicar(versionId: string, vigenteDesde: string): Promise<void> {
    await transaccionEnCurso()
      .update(versiones)
      .set({ estado: 'publicada', vigenteDesde })
      .where(eq(versiones.id, versionId));
  }

  async grafo(desde: string, exceptoRecetaId: string): Promise<GrafoDeRecetas> {
    const vigentes = and(eq(recetas.activa, true), ne(recetas.id, exceptoRecetaId), sigueRigiendo(desde));
    const deUno = await ingredientesPublicados().where(and(vigentes, eq(recetas.rinde, 'un_producto')));
    // Con varios productos, cada uno sale de todos los ingredientes.
    const deVarios = await ingredientesDeVarios().where(vigentes);
    const grafo = new Map<string, string[]>();
    for (const { productoId, ingredienteId } of [...deUno, ...deVarios]) {
      grafo.set(productoId!, [...(grafo.get(productoId!) ?? []), ingredienteId]);
    }
    return grafo;
  }

  async hechosAlVender(articuloIds: readonly string[]): Promise<string[]> {
    if (articuloIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ articuloId: recetas.articuloId })
      .from(recetas)
      .where(
        and(eq(recetas.activa, true), eq(recetas.seHace, 'al_vender'), inArray(recetas.articuloId, [...articuloIds])),
      );
    return filas.map((fila) => fila.articuloId!);
  }

  async articulosAlVender(): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ articuloId: recetas.articuloId })
      .from(recetas)
      .innerJoin(versiones, eq(versiones.recetaId, recetas.id))
      .where(and(eq(recetas.activa, true), eq(recetas.seHace, 'al_vender'), eq(versiones.estado, 'publicada')));
    return filas.map((fila) => fila.articuloId!);
  }

  async saleDeUnaDeVarios(articuloId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: productosDeVersion.id })
      .from(productosDeVersion)
      .innerJoin(versiones, eq(versiones.id, productosDeVersion.versionId))
      .innerJoin(recetas, eq(recetas.id, versiones.recetaId))
      .where(
        and(eq(recetas.activa, true), eq(versiones.estado, 'publicada'), eq(productosDeVersion.articuloId, articuloId)),
      )
      .limit(1);
    return filas.length > 0;
  }

  async seUsaComoIngrediente(articuloId: string): Promise<boolean> {
    const filas = await ingredientesPublicados()
      .where(
        and(
          eq(recetas.activa, true),
          eq(versiones.estado, 'publicada'),
          eq(articulosDeRenglon.articuloId, articuloId),
          gt(articulosDeRenglon.cantidad, '0'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }
}
