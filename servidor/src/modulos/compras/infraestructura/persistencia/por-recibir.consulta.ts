import { asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import type { OrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { LineaPorRecibirDto, PorRecibirDto } from '../../aplicacion/dto/recepcion.dto.js';
import { entraABodega } from '../../dominio/recepcion.js';

async function productosDe(ids: string[]) {
  if (ids.length === 0) return { articulosPorId: new Map(), lotesDe: [] };
  const deArticulos = await transaccionEnCurso()
    .select({ id: articulos.id, manejaLotes: articulos.manejaLotes, pideVencimiento: articulos.manejaVencimiento })
    .from(articulos)
    .where(inArray(articulos.id, ids));
  const lotesDe = await transaccionEnCurso()
    .select({
      id: lotes.id,
      articuloId: lotes.articuloId,
      codigo: lotes.codigo,
      fechaDeVencimiento: lotes.fechaDeVencimiento,
    })
    .from(lotes)
    .where(inArray(lotes.articuloId, ids))
    .orderBy(asc(lotes.codigo));
  return { articulosPorId: new Map(deArticulos.map((a) => [a.id, a])), lotesDe };
}

type Productos = Awaited<ReturnType<typeof productosDe>>;

function lineaDe(linea: OrdenDto['lineas'][number], { articulosPorId, lotesDe }: Productos): LineaPorRecibirDto {
  const conBodega = entraABodega(linea);
  const articulo = conBodega ? articulosPorId.get(linea.articuloId!) : undefined;
  const { id, descripcion, unidadNombre, tipo, cantidad, recibida, pendiente } = linea;
  return {
    ...{ lineaId: id, descripcion, unidadNombre, tipo, cantidad, recibida, pendiente, entraABodega: conBodega },
    manejaLotes: articulo?.manejaLotes ?? false,
    pideVencimiento: articulo?.pideVencimiento ?? false,
    lotes: articulo?.manejaLotes
      ? lotesDe.filter((lote) => lote.articuloId === linea.articuloId).map(({ articuloId: _, ...lote }) => lote)
      : [],
  };
}

/** Lo que se muestra al recibir. Las bodegas salen por RLS: solo las que el usuario tiene. */
export async function loPorRecibir(orden: OrdenDto): Promise<PorRecibirDto> {
  const deBodega = orden.lineas.filter(entraABodega);
  const productos = await productosDe(deBodega.map((linea) => linea.articuloId!));
  const disponibles =
    deBodega.length === 0
      ? []
      : await transaccionEnCurso()
          .select({ id: bodegas.id, nombre: bodegas.nombre })
          .from(bodegas)
          .where(eq(bodegas.activo, true))
          .orderBy(asc(bodegas.nombre));
  return {
    revision: orden.revision,
    proveedorNombre: orden.proveedorNombre,
    lineas: orden.lineas.map((linea) => lineaDe(linea, productos)),
    bodegas: disponibles,
  };
}
