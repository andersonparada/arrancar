import { asc, desc, eq, inArray } from 'drizzle-orm';
import { agruparPor } from '../../../core/compartido/dominio/agrupar.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ProductoDeVersion } from '../../dominio/productos.js';
import type { Renglon, Version } from '../../dominio/receta.js';
import { productosDeVersion } from './productos.tablas.js';
import { articulosDeRenglon, renglones } from './renglones.tablas.js';
import { versiones } from './versiones.tablas.js';

type FilaDeArticulo = typeof articulosDeRenglon.$inferSelect;

const aArticulo = (fila: FilaDeArticulo) => ({
  articuloId: fila.articuloId,
  cantidad: fila.cantidad,
  unidadId: fila.unidadId,
  mermaPorcentaje: fila.mermaPorcentaje,
  principal: fila.principal,
});

const articulosDe = (renglonIds: string[]): Promise<FilaDeArticulo[]> =>
  transaccionEnCurso()
    .select()
    .from(articulosDeRenglon)
    .where(inArray(articulosDeRenglon.renglonId, renglonIds))
    .orderBy(desc(articulosDeRenglon.principal), asc(articulosDeRenglon.creadoEn), asc(articulosDeRenglon.articuloId));

/** Los renglones de varias versiones, cada uno con sus artículos (el principal primero). */
async function renglonesDe(versionIds: string[]): Promise<Map<string, Renglon[]>> {
  const porVersion = new Map<string, Renglon[]>();
  if (versionIds.length === 0) return porVersion;
  const transaccion = transaccionEnCurso();
  const filas = await transaccion
    .select()
    .from(renglones)
    .where(inArray(renglones.versionId, versionIds))
    .orderBy(asc(renglones.orden));
  if (filas.length === 0) return porVersion;
  const articulos = await articulosDe(filas.map((fila) => fila.id));
  for (const { id, versionId, nombre, veces, seEligeAlVender, sePuedeQuitar, esBase } of filas) {
    const suyos = articulos.filter((a) => a.renglonId === id).map(aArticulo);
    const renglon = { id, nombre, veces, seEligeAlVender, sePuedeQuitar, esBase, articulos: suyos };
    porVersion.set(versionId, [...(porVersion.get(versionId) ?? []), renglon]);
  }
  return porVersion;
}

const aProducto = (fila: typeof productosDeVersion.$inferSelect): ProductoDeVersion => ({
  ...{ articuloId: fila.articuloId, unidadId: fila.unidadId, clase: fila.clase },
  ...{ precioDeReferencia: fila.precioDeReferencia, sinIva: fila.sinIva },
  ...{ usarSiemprePrecio: fila.usarSiemprePrecio, diasDeVida: fila.diasDeVida },
});

async function productosDe(versionIds: string[]): Promise<Map<string, ProductoDeVersion[]>> {
  if (versionIds.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select()
    .from(productosDeVersion)
    .where(inArray(productosDeVersion.versionId, versionIds))
    .orderBy(asc(productosDeVersion.orden));
  const grupos = agruparPor(filas, (fila) => fila.versionId);
  return new Map([...grupos].map(([versionId, suyos]) => [versionId, suyos.map(aProducto)]));
}

/** Las versiones de una receta, de la más nueva a la más antigua. */
export async function versionesDe(recetaId: string): Promise<Version[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(versiones)
    .where(eq(versiones.recetaId, recetaId))
    .orderBy(desc(versiones.numero));
  const ids = filas.map((fila) => fila.id);
  const porVersion = await renglonesDe(ids);
  const productos = await productosDe(ids);
  return filas.map(
    ({ empresaId: _e, creadoEn: _c, creadoPor: _p, actualizadoEn: _a, actualizadoPor: _q, ...fila }) => ({
      ...fila,
      renglones: porVersion.get(fila.id) ?? [],
      productos: productos.get(fila.id) ?? [],
    }),
  );
}

async function insertarRenglones(versionId: string, empresaId: string, lista: Renglon[]): Promise<void> {
  const transaccion = transaccionEnCurso();
  for (const [posicion, { articulos, id: _id, ...renglon }] of lista.entries()) {
    const [creado] = await transaccion
      .insert(renglones)
      .values({ ...renglon, versionId, empresaId, orden: posicion + 1 })
      .returning({ id: renglones.id });
    await transaccion
      .insert(articulosDeRenglon)
      .values(articulos.map((articulo) => ({ ...articulo, empresaId, renglonId: creado!.id })));
  }
}

async function reemplazarProductos(versionId: string, empresaId: string, lista: ProductoDeVersion[]): Promise<void> {
  const transaccion = transaccionEnCurso();
  await transaccion.delete(productosDeVersion).where(eq(productosDeVersion.versionId, versionId));
  if (lista.length === 0) return;
  const filas = lista.map((producto, i) => ({ ...producto, versionId, empresaId, orden: i + 1 }));
  await transaccion.insert(productosDeVersion).values(filas);
}

/** Crea el borrador o reemplaza su contenido (borrar lo que lleva es posible porque no está publicado). */
export async function escribirBorrador(version: Version, empresaId: string): Promise<void> {
  const transaccion = transaccionEnCurso();
  const { renglones: lista, productos, id, ...datos } = version;
  await transaccion
    .insert(versiones)
    .values({ ...datos, id, empresaId })
    .onConflictDoUpdate({ target: versiones.id, set: { ...datos, actualizadoEn: new Date() } });
  await transaccion.delete(renglones).where(eq(renglones.versionId, id));
  await insertarRenglones(id, empresaId, lista);
  await reemplazarProductos(id, empresaId, productos);
}
