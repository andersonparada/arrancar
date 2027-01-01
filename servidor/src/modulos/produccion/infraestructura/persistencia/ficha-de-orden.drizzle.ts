import { asc, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  aCentavos as aCentavosConSigno,
  deCentavos as deCentavosConSigno,
} from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ajustes } from '../../../inventarios/infraestructura/persistencia/ajustes.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ConsumoDto, OrdenDto, PerdidaDto } from '../../aplicacion/dto/orden.dto.js';
import { aCantidad, aCentavos, deCentavos, dividir } from '../../dominio/decimales.js';
import { esperadoDeLoQueSalio } from '../../dominio/reportes/esperado-contra-real.js';
import { consumosDeOrden, perdidasDeOrden } from './consumos.tablas.js';
import { PRODUCIDA_VIGENTE } from './costo-vigente.sql.js';
import { productoDelLote } from './nombres-de-productos.consulta.js';
import { productosDeLaFicha } from './productos-de-la-ficha.consulta.js';
import { ordenes } from './ordenes.tablas.js';
import { recetas } from './recetas.tablas.js';
import { renglones } from './renglones.tablas.js';
import { versiones } from './versiones.tablas.js';

const deInsumos = alias(bodegas, 'bodega_de_insumos');
const deProducto = alias(bodegas, 'bodega_de_producto');

async function cabeceraDe(id: string) {
  const [fila] = await transaccionEnCurso()
    .select({
      orden: ordenes,
      producida: PRODUCIDA_VIGENTE,
      receta: { recetaId: recetas.id, recetaNombre: recetas.nombre, articuloId: recetas.articuloId },
      versionNumero: versiones.numero,
      articuloNombre: productoDelLote,
      unidadNombre: unidades.nombre,
      bodegaDeInsumosNombre: deInsumos.nombre,
      bodegaDeProductoNombre: deProducto.nombre,
      loteCodigo: lotes.codigo,
    })
    .from(ordenes)
    .innerJoin(versiones, eq(versiones.id, ordenes.versionId))
    .innerJoin(recetas, eq(recetas.id, versiones.recetaId))
    .leftJoin(articulos, eq(articulos.id, recetas.articuloId))
    .innerJoin(unidades, eq(unidades.id, versiones.unidadId))
    .innerJoin(deInsumos, eq(deInsumos.id, ordenes.bodegaDeInsumosId))
    .innerJoin(deProducto, eq(deProducto.id, ordenes.bodegaDeProductoId))
    .leftJoin(lotes, eq(lotes.id, ordenes.loteId))
    .where(eq(ordenes.id, id));
  return fila;
}

const consumosDe = (ordenId: string): Promise<ConsumoDto[]> =>
  transaccionEnCurso()
    .select({
      renglonId: consumosDeOrden.renglonId,
      articuloId: consumosDeOrden.articuloId,
      articuloNombre: articulos.nombre,
      loteId: consumosDeOrden.loteId,
      loteCodigo: lotes.codigo,
      unidadNombre: unidades.nombre,
      cantidadEsperada: consumosDeOrden.cantidadEsperada,
      cantidadUsada: consumosDeOrden.cantidadUsada,
      cantidadPerdida: consumosDeOrden.cantidadPerdida,
      unidadId: consumosDeOrden.unidadId,
      esBase: sql<boolean>`coalesce(${renglones.esBase}, false)`,
      nota: consumosDeOrden.nota,
      costo: consumosDeOrden.costo,
    })
    .from(consumosDeOrden)
    .innerJoin(articulos, eq(articulos.id, consumosDeOrden.articuloId))
    .innerJoin(unidades, eq(unidades.id, consumosDeOrden.unidadId))
    .leftJoin(lotes, eq(lotes.id, consumosDeOrden.loteId))
    .leftJoin(renglones, eq(renglones.id, consumosDeOrden.renglonId))
    .where(eq(consumosDeOrden.ordenId, ordenId))
    .orderBy(asc(articulos.nombre), asc(lotes.codigo));

const perdidasDe = (ordenId: string): Promise<PerdidaDto[]> =>
  transaccionEnCurso()
    .select({ ajusteId: ajustes.id, numero: ajustes.numero, estado: ajustes.estado })
    .from(perdidasDeOrden)
    .innerJoin(ajustes, eq(ajustes.id, perdidasDeOrden.ajusteId))
    .where(eq(perdidasDeOrden.ordenId, ordenId))
    .orderBy(asc(ajustes.numero));

/** Centavos de un monto que puede ser negativo: un costo también baja. */
const conSigno = (monto: string): bigint => BigInt(aCentavosConSigno(monto));

/** Lo puesto al día y lo que falta: un cambio de costo posterior no reescribe la orden. */
async function cambiosDe(ordenId: string): Promise<{ puestos: bigint; pendiente: bigint }> {
  const { rows } = await transaccionEnCurso().execute<{ puestos: string; pendiente: string }>(sql`
    select (select coalesce(sum(monto), 0) from produccion.actualizaciones_de_costo
             where orden_id = ${ordenId} and estado = 'vigente')::text as puestos,
           (select coalesce(sum(monto), 0) from produccion.diferencias_de_costo
             where orden_id = ${ordenId} and actualizacion_id is null)::text as pendiente`);
  return { puestos: conSigno(rows[0]!.puestos), pendiente: conSigno(rows[0]!.pendiente) };
}

const esperadoDe = (orden: typeof ordenes.$inferSelect): number =>
  esperadoDeLoQueSalio({
    buenos: orden.cantidadProducida ?? '0',
    danados: orden.cantidadDanada,
    preparada: orden.cantidadPreparada,
    esperadoCentavos: Number(aCentavos(orden.costoEsperado ?? '0')),
  });

/** Con varios productos: si al guardar lo de poco valor ya valía más que todo el lote. */
async function sobrantesSobreElCosto(orden: typeof ordenes.$inferSelect): Promise<boolean> {
  if (orden.rinde !== 'varios') return false;
  const { rows } = await transaccionEnCurso().execute<{ sobre: boolean }>(sql`
    select coalesce(sum(valor_de_reparto), 0) > ${orden.costoTotal ?? '0'}::numeric as sobre
      from produccion.productos_de_orden where orden_id = ${orden.id} and clase = 'subproducto'`);
  return rows[0]!.sobre;
}

async function costosDe(orden: typeof ordenes.$inferSelect) {
  const total = orden.costoTotal ?? '0';
  const salieron = aCantidad(orden.cantidadProducida ?? '0') + aCantidad(orden.cantidadDanada);
  const { puestos, pendiente } = await cambiosDe(orden.id);
  const actual = aCentavos(total) + puestos;
  const porUnidad = (centavos: bigint) =>
    salieron > 0n && centavos >= 0n ? deCentavos(dividir(centavos * 10_000n, salieron)) : null;
  return {
    manoDeObra: orden.manoDeObra,
    gastosIndirectos: orden.gastosIndirectos,
    costoDeInsumos: orden.costoDeInsumos ?? '0',
    costoTotal: total,
    // Lo que debió costar lo que salió, como en el reporte «esperado contra real».
    costoEsperado: orden.rinde === 'varios' ? (orden.costoEsperado ?? '0') : deCentavos(BigInt(esperadoDe(orden))),
    costoPorUnidad: porUnidad(aCentavos(total)),
    cambiosPuestosAlDia: deCentavosConSigno(Number(puestos)),
    costoActual: deCentavosConSigno(Number(actual)),
    costoActualPorUnidad: porUnidad(actual),
    // Lo anulado deshizo sus movimientos: no queda nada que poner al día.
    porPonerAlDia: deCentavosConSigno(orden.estado === 'terminada' ? Number(pendiente) : 0),
    sobrantesValenMasQueElLote: await sobrantesSobreElCosto(orden),
  };
}

/** La ficha de un lote, con sus costos; `null` si no existe o no se ve. */
export async function fichaDeOrden(id: string): Promise<OrdenDto | null> {
  const fila = await cabeceraDe(id);
  if (!fila) return null;
  const { orden: anotada, producida, receta, ...nombres } = fila;
  // Lo corregido manda sobre lo anotado, también en los costos por unidad.
  const orden = { ...anotada, cantidadProducida: producida };
  const perdidas = await perdidasDe(id);
  return {
    ...receta,
    ...nombres,
    ...{ id: orden.id, anio: orden.anio, numero: orden.numero, fecha: orden.fecha, estado: orden.estado },
    rinde: orden.rinde,
    productos: await productosDeLaFicha(id),
    ...{ bodegaDeInsumosId: orden.bodegaDeInsumosId, bodegaDeProductoId: orden.bodegaDeProductoId },
    cantidadPreparada: orden.cantidadPreparada,
    cantidadProducida: orden.cantidadProducida ?? '0',
    cantidadDanada: orden.cantidadDanada,
    ...{ loteId: orden.loteId, venceEl: orden.venceEl, diferenciaConfirmada: orden.diferenciaConfirmada },
    ...{ notaDeDiferencia: orden.notaDeDiferencia, motivoDeAnulacion: orden.motivoDeAnulacion },
    consumos: await consumosDe(id),
    perdidas,
    perdidaRechazada: perdidas.some((perdida) => perdida.estado === 'rechazado'),
    costos: await costosDe(orden),
  };
}
