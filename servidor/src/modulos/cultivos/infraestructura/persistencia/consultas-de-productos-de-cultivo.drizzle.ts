import { asc, eq, isNotNull, sql } from 'drizzle-orm';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ProductoConCultivoDto, ProductoDeCultivoDto } from '../../aplicacion/dto/producto-de-cultivo.dto.js';
import type { ConsultasDeProductosDeCultivo } from '../../aplicacion/puertos/productos-de-cultivo.js';
import { cultivos } from './cultivos.tablas.js';
import { destinos } from './destinos.tablas.js';
import { productosDeCultivo as productos } from './productos-de-cultivo.tablas.js';

const columnas = {
  id: productos.id,
  articuloId: productos.articuloId,
  articuloNombre: articulos.nombre,
  unidadBaseNombre: unidades.nombre,
  destinoId: productos.destinoId,
  destinoNombre: destinos.nombre,
  papel: productos.papel,
  precioDeReferencia: productos.precioDeReferencia,
  costosDeVentaEstimados: productos.costosDeVentaEstimados,
  cuentaEnProduccion: productos.cuentaEnProduccion,
  mermaNormalPct: productos.mermaNormalPct,
};

const ordenDePapel = sql`case ${productos.papel} when 'principal' then 0 when 'coproducto' then 1 else 2 end`;

export class ConsultasDeProductosDeCultivoDrizzle implements ConsultasDeProductosDeCultivo {
  /** @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa. */
  async listar(cultivoId: string): Promise<ProductoDeCultivoDto[]> {
    await exigirQueExista(cultivos, cultivoId, 'El cultivo');
    return transaccionEnCurso()
      .select(columnas)
      .from(productos)
      .innerJoin(articulos, eq(productos.articuloId, articulos.id))
      .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
      .leftJoin(destinos, eq(productos.destinoId, destinos.id))
      .where(eq(productos.cultivoId, cultivoId))
      .orderBy(ordenDePapel, asc(articulos.nombre));
  }

  async listarTodos(): Promise<ProductoConCultivoDto[]> {
    return transaccionEnCurso()
      .select({ ...columnas, cultivoId: productos.cultivoId, cultivoNombre: cultivos.nombre })
      .from(productos)
      .innerJoin(cultivos, eq(productos.cultivoId, cultivos.id))
      .innerJoin(articulos, eq(productos.articuloId, articulos.id))
      .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
      .leftJoin(destinos, eq(productos.destinoId, destinos.id))
      .orderBy(asc(cultivos.nombre), ordenDePapel, asc(articulos.nombre));
  }

  async cultivosConDestino(): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ cultivoId: productos.cultivoId })
      .from(productos)
      .where(isNotNull(productos.destinoId));
    return filas.map(({ cultivoId }) => cultivoId);
  }
}
