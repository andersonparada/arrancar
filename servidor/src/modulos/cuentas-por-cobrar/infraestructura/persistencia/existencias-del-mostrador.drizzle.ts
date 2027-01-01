import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { existencias } from '../../../inventarios/infraestructura/persistencia/existencias.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type {
  ArticuloDelMostradorDto,
  LoteDelMostradorDto,
} from '../../aplicacion/dto/existencias-del-mostrador.dto.js';
import { sinLoApartado, type Apartado } from '../../aplicacion/apoyo/ventas/apartado-del-mostrador.js';
import { productos } from './productos.tablas.js';

const cantidad = sql<string>`coalesce(sum(${existencias.cantidad}), 0)::numeric(16,4)::text`;

/** Lo de la unidad base que el mostrador necesita: su símbolo y si se vende por peso o volumen (también por monto). */
const DEL_ARTICULO = {
  articuloId: articulos.id,
  unidad: unidades.simbolo,
  porPesoOVolumen: sql<boolean>`${unidades.magnitud} in ('masa', 'volumen')`,
  manejaLotes: articulos.manejaLotes,
};

/** Los artículos de los productos activos que se venden, con su unidad base. */
const articulosALaVenta = () =>
  transaccionEnCurso()
    .selectDistinct(DEL_ARTICULO)
    .from(productos)
    .innerJoin(articulos, eq(articulos.id, productos.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    // Lo que se hace al momento de venderlo no tiene existencia propia.
    .where(and(eq(productos.activo, true), ne(productos.descarga, 'receta')))
    .orderBy(asc(articulos.id));

async function disponibles(bodegaId: string, ids: string[]): Promise<Map<string, string>> {
  const filas = await transaccionEnCurso()
    .select({ articuloId: existencias.articuloId, disponible: cantidad })
    .from(existencias)
    .where(and(eq(existencias.bodegaId, bodegaId), inArray(existencias.articuloId, ids)))
    .groupBy(existencias.articuloId);
  return new Map(filas.map((fila) => [fila.articuloId, fila.disponible]));
}

/** La antigüedad de un lote: cuándo se fabricó (o cosechó) y, sin ese dato, cuándo se anotó. */
const antiguedad = sql`coalesce(${lotes.fechaDeFabricacion}, ${lotes.creadoEn}::date)`;

/** Los lotes con existencia: primero el que vence antes; los sin vencimiento, del más antiguo al más nuevo. */
async function lotesConExistencia(bodegaId: string, ids: string[]) {
  return transaccionEnCurso()
    .select({
      articuloId: existencias.articuloId,
      id: lotes.id,
      codigo: lotes.codigo,
      fechaDeVencimiento: lotes.fechaDeVencimiento,
      disponible: sql<string>`${existencias.cantidad}::text`,
    })
    .from(existencias)
    .innerJoin(lotes, eq(lotes.id, existencias.loteId))
    .where(
      and(eq(existencias.bodegaId, bodegaId), inArray(existencias.articuloId, ids), sql`${existencias.cantidad} > 0`),
    )
    .orderBy(asc(lotes.fechaDeVencimiento), asc(antiguedad), asc(lotes.creadoEn), asc(lotes.codigo));
}

/** Los lotes de cada artículo, en una sola pasada. */
function porArticuloDe(filas: Awaited<ReturnType<typeof lotesConExistencia>>): Map<string, LoteDelMostradorDto[]> {
  const grupos = new Map<string, LoteDelMostradorDto[]>();
  for (const { articuloId, ...lote } of filas) {
    const grupo = grupos.get(articuloId);
    if (grupo) grupo.push(lote);
    else grupos.set(articuloId, [lote]);
  }
  return grupos;
}

/** La existencia de la bodega para quien vende, sin costos y con la seguridad por bodega. */
export async function existenciasDelMostrador(bodegaId: string): Promise<ArticuloDelMostradorDto[]> {
  return conExistencias(bodegaId, await articulosALaVenta());
}

/** Lo mismo para unos artículos dados, se sigan vendiendo o no (la bandeja «Por descargar»). */
export async function existenciasDeArticulos(
  bodegaId: string,
  articuloIds: readonly string[],
): Promise<ArticuloDelMostradorDto[]> {
  if (articuloIds.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select(DEL_ARTICULO)
    .from(articulos)
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .where(inArray(articulos.id, [...articuloIds]));
  return conExistencias(bodegaId, filas);
}

type Articulo = Awaited<ReturnType<typeof articulosALaVenta>>[number];

/** Lo que las pérdidas por aprobar apartan en la bodega: existe en el papel, pero no se puede vender. */
async function apartadoEn(bodegaId: string, ids: string[]): Promise<Apartado[]> {
  const { rows } = await transaccionEnCurso().execute<Apartado & Record<string, unknown>>(sql`
    select articulo_id as "articuloId", lote_id as "loteId", cantidad::text as cantidad
      from inventarios.cantidades_apartadas(${sql.param(ids)}::uuid[])
     where bodega_id = ${bodegaId}`);
  return rows;
}

async function conExistencias(bodegaId: string, aLaVenta: Articulo[]): Promise<ArticuloDelMostradorDto[]> {
  if (aLaVenta.length === 0) return [];
  const ids = aLaVenta.map((articulo) => articulo.articuloId);
  const porArticulo = await disponibles(bodegaId, ids);
  const deLotes = await lotesConExistencia(bodegaId, ids);
  const lotesDe = porArticuloDe(deLotes);
  const apartado = await apartadoEn(bodegaId, ids);
  return aLaVenta.map((articulo) =>
    sinLoApartado(
      {
        ...articulo,
        disponible: porArticulo.get(articulo.articuloId) ?? '0.0000',
        lotes: lotesDe.get(articulo.articuloId) ?? [],
      },
      apartado.filter((a) => a.articuloId === articulo.articuloId),
    ),
  );
}
