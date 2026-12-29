import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type {
  IngredienteGuardado,
  RepositorioDePreparaciones,
} from '../../aplicacion/puertos/repositorio-de-preparaciones.js';
import type { Preparacion } from '../../dominio/preparacion.js';
import { preparaciones, renglonesDePreparacion } from './preparaciones.tablas.js';
import { articulosDeRenglon, renglones } from './renglones.tablas.js';

const columnas = {
  renglonId: renglonesDePreparacion.renglonId,
  nombre: renglones.nombre,
  articuloId: renglonesDePreparacion.articuloId,
  unidadId: renglonesDePreparacion.unidadId,
  cantidad: renglonesDePreparacion.cantidad,
  veces: renglonesDePreparacion.veces,
  quitado: renglonesDePreparacion.quitado,
};

/** Los renglones de las preparaciones vigentes de esas líneas, en el orden de la receta. */
const filasDe = (lineaIds: readonly string[]) =>
  transaccionEnCurso()
    .select({
      ...columnas,
      lineaId: preparaciones.lineaDeVentaId,
      ventaId: preparaciones.ventaId,
      versionId: preparaciones.versionId,
      vendida: preparaciones.cantidad,
    })
    .from(preparaciones)
    .innerJoin(renglonesDePreparacion, eq(renglonesDePreparacion.preparacionId, preparaciones.id))
    .innerJoin(renglones, eq(renglones.id, renglonesDePreparacion.renglonId))
    .innerJoin(articulos, eq(articulos.id, renglonesDePreparacion.articuloId))
    .where(and(eq(preparaciones.vigente, true), inArray(preparaciones.lineaDeVentaId, [...lineaIds])))
    .orderBy(asc(renglones.orden), asc(articulos.nombre), asc(renglonesDePreparacion.quitado));

/** Los artículos que la receta admite en cada uno de esos renglones, por nombre. */
async function articulosDe(renglonIds: string[]) {
  return transaccionEnCurso()
    .select({
      ...{ renglonId: articulosDeRenglon.renglonId, articuloId: articulos.id, nombre: articulos.nombre },
      activo: articulos.activo,
    })
    .from(articulosDeRenglon)
    .innerJoin(articulos, eq(articulos.id, articulosDeRenglon.articuloId))
    .where(inArray(articulosDeRenglon.renglonId, renglonIds))
    .orderBy(desc(articulosDeRenglon.principal), asc(articulos.nombre));
}

export class RepositorioDePreparacionesDrizzle implements RepositorioDePreparaciones {
  async deLineas(lineaIds: readonly string[]): Promise<Map<string, IngredienteGuardado[]>> {
    const porLinea = new Map<string, IngredienteGuardado[]>();
    if (lineaIds.length === 0) return porLinea;
    const filas = (await filasDe(lineaIds)).filter((fila) => !fila.quitado);
    if (filas.length === 0) return porLinea;
    const permitidos = await articulosDe(filas.map((fila) => fila.renglonId));
    for (const { lineaId, ventaId: _v, versionId: _r, vendida: _c, ...fila } of filas) {
      const suyos = permitidos.filter((p) => p.renglonId === fila.renglonId);
      // Donde se podía elegir, el nombre del ingrediente no dice cuál es: se usa el del artículo.
      const nombre = suyos.length > 1 ? suyos.find((p) => p.articuloId === fila.articuloId)!.nombre : fila.nombre;
      const alternativas = suyos
        .filter((p) => p.articuloId !== fila.articuloId && p.activo)
        .map(({ articuloId, nombre: otro }) => ({ articuloId, nombre: otro }));
      porLinea.set(lineaId, [...(porLinea.get(lineaId) ?? []), { ...fila, nombre, alternativas }]);
    }
    return porLinea;
  }

  async vigenteDe(lineaId: string): Promise<Preparacion | null> {
    const filas = await filasDe([lineaId]);
    const [primera] = filas;
    if (!primera) return null;
    const { ventaId, versionId, vendida } = primera;
    const lista = filas.map(({ lineaId: _l, ventaId: _v, versionId: _r, vendida: _c, ...renglon }) => renglon);
    return { ventaId, versionId, lineaDeVentaId: lineaId, cantidad: vendida, renglones: lista };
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

  async cerrarDeLaLinea(lineaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(preparaciones)
      .set({ vigente: false })
      .where(and(eq(preparaciones.lineaDeVentaId, lineaId), eq(preparaciones.vigente, true)));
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
