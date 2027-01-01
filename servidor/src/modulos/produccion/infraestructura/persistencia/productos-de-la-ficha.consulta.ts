import { sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ProductoDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import { aCantidad } from '../../dominio/decimales.js';
import { CAMBIO_EN_BASE, CANTIDAD_BUENA_VIGENTE, PUESTO_AL_DIA } from './costo-vigente.sql.js';
import { productosDeOrden } from './productos.tablas.js';

const unidadBase = alias(unidades, 'unidad_base');

const columnas = {
  articuloId: sql<string>`p.articulo_id`,
  articuloNombre: articulos.nombre,
  unidadNombre: unidades.nombre,
  unidadBaseNombre: unidadBase.nombre,
  clase: sql<ProductoDeOrdenDto['clase']>`p.clase`,
  cantidadBuena: sql<string>`${CANTIDAD_BUENA_VIGENTE}::text`,
  cantidadDanada: sql<string>`p.cantidad_danada::text`,
  cantidadEnBase: sql<string>`(coalesce((select e.cantidad from inventarios.movimientos e
    where e.id = p.movimiento_id), 0) + ${CAMBIO_EN_BASE})::numeric(14,4)::text`,
  loteId: sql<string | null>`p.lote_id`,
  loteCodigo: lotes.codigo,
  venceEl: sql<string | null>`p.vence_el::text`,
  precioUsado: sql<string | null>`p.precio_usado::text`,
  origenDelPrecio: sql<ProductoDeOrdenDto['origenDelPrecio']>`p.origen_del_precio`,
  costo: sql<string>`(p.costo + ${PUESTO_AL_DIA})::text`,
};

type Cifras = Record<'costo' | 'cantidadBuena' | 'cantidadDanada', string>;

/** El costo por cada unidad que salió, buena o dañada. */
const porUnidad = ({ costo, cantidadBuena, cantidadDanada }: Cifras) => {
  const centavos = aCentavos(costo);
  const salio = Number(aCantidad(cantidadBuena) + aCantidad(cantidadDanada));
  return deCentavos(Math.round((centavos * 10_000) / salio));
};

/** Lo que salió del lote, con lo que hoy cuesta cada cosa. */
export async function productosDeLaFicha(ordenId: string): Promise<ProductoDeOrdenDto[]> {
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(sql`${productosDeOrden} as p`)
    .innerJoin(articulos, sql`${articulos.id} = p.articulo_id`)
    .innerJoin(unidades, sql`${unidades.id} = p.unidad_id`)
    .innerJoin(unidadBase, sql`${unidadBase.id} = ${articulos.unidadBaseId}`)
    .leftJoin(lotes, sql`${lotes.id} = p.lote_id`)
    .where(sql`p.orden_id = ${ordenId}`)
    .orderBy(sql`p.orden`);
  return filas.map((fila) => ({ ...fila, costoPorUnidad: porUnidad(fila) }));
}
