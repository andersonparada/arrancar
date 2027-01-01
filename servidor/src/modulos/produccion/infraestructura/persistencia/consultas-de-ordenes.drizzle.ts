import { and, asc, desc, eq, gte, inArray, lte, ne, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ajustes } from '../../../inventarios/infraestructura/persistencia/ajustes.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { existencias } from '../../../inventarios/infraestructura/persistencia/existencias.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ConsultasDeOrdenes } from '../../aplicacion/puertos/consultas-de-ordenes.js';
import type { FiltrosDeOrdenes, OrdenDto, OrdenEnListaDto } from '../../aplicacion/dto/orden.dto.js';
import { perdidasDeOrden } from './consumos.tablas.js';
import { PRODUCIDA_VIGENTE } from './costo-vigente.sql.js';
import { fichaDeOrden } from './ficha-de-orden.drizzle.js';
import { productoDelLote } from './nombres-de-productos.consulta.js';
import { ordenes } from './ordenes.tablas.js';
import { recetas } from './recetas.tablas.js';
import { versiones } from './versiones.tablas.js';

const enLista = {
  id: ordenes.id,
  anio: ordenes.anio,
  numero: ordenes.numero,
  fecha: ordenes.fecha,
  estado: ordenes.estado,
  recetaNombre: recetas.nombre,
  rinde: ordenes.rinde,
  cantidadPreparada: ordenes.cantidadPreparada,
  articuloNombre: productoDelLote,
  unidadNombre: unidades.nombre,
  cantidadProducida: PRODUCIDA_VIGENTE,
  cantidadDanada: ordenes.cantidadDanada,
};

const filtrosDe = ({ desde, hasta, estado }: FiltrosDeOrdenes): SQL | undefined =>
  and(
    desde ? gte(ordenes.fecha, desde) : undefined,
    hasta ? lte(ordenes.fecha, hasta) : undefined,
    estado ? eq(ordenes.estado, estado) : undefined,
  );

/** El factor de las unidades de volumen está en galones. */
const LITROS_POR_UNIDAD = sql<
  string | null
>`case when ${unidades.magnitud} = 'volumen' then round(${unidades.factorALaReferencia} * 3.785411784, 4)::text end`;

export class ConsultasDeOrdenesDrizzle implements ConsultasDeOrdenes {
  async listar(filtros: FiltrosDeOrdenes): Promise<OrdenEnListaDto[]> {
    const filas = await transaccionEnCurso()
      .select(enLista)
      .from(ordenes)
      .innerJoin(versiones, eq(versiones.id, ordenes.versionId))
      .innerJoin(recetas, eq(recetas.id, versiones.recetaId))
      .leftJoin(articulos, eq(articulos.id, recetas.articuloId))
      .innerJoin(unidades, eq(unidades.id, versiones.unidadId))
      .where(filtrosDe(filtros))
      .orderBy(desc(ordenes.fecha), desc(ordenes.numero));
    return filas.map((fila) => ({ ...fila, cantidadProducida: fila.cantidadProducida ?? '0' }));
  }

  obtener(id: string): Promise<OrdenDto | null> {
    return fichaDeOrden(id);
  }

  async nombreDeBodega(id: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: bodegas.nombre })
      .from(bodegas)
      .where(eq(bodegas.id, id));
    return fila?.nombre ?? null;
  }

  bodegasActivas() {
    return transaccionEnCurso()
      .select({ id: bodegas.id, nombre: bodegas.nombre })
      .from(bodegas)
      .where(eq(bodegas.activo, true))
      .orderBy(asc(bodegas.nombre), asc(bodegas.id));
  }

  async ultimaCaptura() {
    const [fila] = await transaccionEnCurso()
      .select({
        recetaId: versiones.recetaId,
        bodegaDeInsumosId: ordenes.bodegaDeInsumosId,
        bodegaDeProductoId: ordenes.bodegaDeProductoId,
      })
      .from(ordenes)
      .innerJoin(versiones, eq(versiones.id, ordenes.versionId))
      .orderBy(desc(ordenes.creadoEn))
      .limit(1);
    return fila ?? null;
  }

  async nombresDeArticulos(ids: readonly string[]): Promise<Map<string, string>> {
    const filas = await transaccionEnCurso()
      .select({ id: articulos.id, nombre: articulos.nombre })
      .from(articulos)
      .where(inArray(articulos.id, [...ids]));
    return new Map(filas.map((fila) => [fila.id, fila.nombre]));
  }

  articulosConExistencia() {
    return transaccionEnCurso()
      .select({
        articuloId: articulos.id,
        articuloNombre: articulos.nombre,
        unidadId: unidades.id,
        unidadNombre: unidades.nombre,
        llevaVencimiento: articulos.manejaVencimiento,
        // El factor de las unidades de masa está en libras.
        librasPorUnidad: sql<
          string | null
        >`case when ${unidades.magnitud} = 'masa' then ${unidades.factorALaReferencia}::text end`,
        litrosPorUnidad: LITROS_POR_UNIDAD,
      })
      .from(articulos)
      .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
      .where(and(eq(articulos.activo, true), eq(articulos.llevaExistencia, true)))
      .orderBy(asc(articulos.nombre), asc(articulos.id));
  }

  async litrosPorUnidad(unidadIds: readonly string[]): Promise<Map<string, string>> {
    const filas = await transaccionEnCurso()
      .select({ id: unidades.id, litros: LITROS_POR_UNIDAD })
      .from(unidades)
      .where(inArray(unidades.id, [...unidadIds]));
    return new Map(filas.flatMap(({ id, litros }) => (litros === null ? [] : [[id, litros]])));
  }

  async existenciaEn(bodegaId: string, articuloId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: sql<string>`coalesce(sum(${existencias.cantidad}), 0)::numeric(14,4)::text` })
      .from(existencias)
      .where(and(eq(existencias.bodegaId, bodegaId), eq(existencias.articuloId, articuloId)));
    return fila!.cantidad;
  }

  async loteDelMovimiento(movimientoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ loteId: movimientos.loteId })
      .from(movimientos)
      .where(eq(movimientos.id, movimientoId));
    return fila?.loteId ?? null;
  }

  conPerdidaRechazada(hasta: string) {
    return transaccionEnCurso()
      .selectDistinct({ numero: ordenes.numero, anio: ordenes.anio })
      .from(ordenes)
      .innerJoin(perdidasDeOrden, eq(perdidasDeOrden.ordenId, ordenes.id))
      .innerJoin(ajustes, eq(ajustes.id, perdidasDeOrden.ajusteId))
      .where(and(ne(ordenes.estado, 'anulada'), eq(ajustes.estado, 'rechazado'), lte(ordenes.fecha, hasta)))
      .orderBy(asc(ordenes.anio), asc(ordenes.numero));
  }
}
