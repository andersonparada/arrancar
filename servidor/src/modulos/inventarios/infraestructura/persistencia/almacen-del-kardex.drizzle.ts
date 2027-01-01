import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';
import { and, asc, between, eq, gte, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioDeMovimiento, SaldoDelArticulo } from '../../dominio/costeo/cambios-del-recorrido.js';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import { deCentavosEnteros, deDiezmilesimas, deMillonesimas } from '../../dominio/decimales.js';
import type { DestinoDeMovimiento } from '../../dominio/costeo/destino-de-movimiento.js';
import type { CambiosPorSalida, RepartoPorSalida } from '../../dominio/costeo/repartos-por-salida.js';
import type {
  AlmacenDelKardex,
  DerivadoDePeps,
  NuevoMovimiento,
  NuevoRecalculo,
} from '../../aplicacion/puertos/almacen-del-kardex.js';
import { CLAVE_DEL_CANDADO_DEL_CIERRE } from './repositorio-de-cierres.drizzle.js';
import { enTandas } from './en-tandas.js';
import { cantidadesApartadas } from './cantidades-apartadas.consulta.js';
import type { CantidadApartada } from '../../dominio/apartado-por-perdida.js';
import { reemplazarCapasDelArticulo } from './capas-del-kardex.js';
import { aMovimientoDelKardex, columnasConReparto } from './movimiento-del-kardex.mapeador.js';
import { agregarRepartosDe, sincronizarRepartosDe } from './repartos-del-kardex.js';
import { articuloParaUnError } from './articulo-para-errores.consulta.js';
import { destinosDeMovimientos } from './destinos-de-movimientos.consulta.js';
import {
  guardarCambiosPorSalida,
  repartosPorSalidaDe,
  repartosPorSalidaDelArticulo,
} from './repartos-por-salida.consultas.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { agregarRastroDeRecalculo } from './rastro-de-recalculo.js';
import { saldosDeArticulos } from './saldos-de-articulos.tablas.js';

const filaNueva = (m: NuevoMovimiento) => ({
  empresaId: deLaTransaccion.empresa(),
  documentoId: m.documentoId,
  articuloId: m.articuloId,
  // Se lee al insertar, ya con el candado del artículo tomado: un cambio de tipo no se cruza.
  tipoDeInventario: sql<TipoDeInventario>`(select tipo_de_inventario from inventarios.articulos where id = ${m.articuloId})`,
  bodegaId: m.bodegaId,
  loteId: m.loteId,
  fecha: m.fecha,
  ordenDelDia: m.ordenDelDia,
  tipo: m.tipo,
  cantidad: deDiezmilesimas(m.cantidad),
  cantidadEscrita: m.cantidadEscrita === null ? null : deDiezmilesimas(m.cantidadEscrita),
  unidadEscritaId: m.unidadEscritaId,
  costoUnitario: deMillonesimas(m.costoUnitario),
  costoTotal: deCentavosEnteros(m.costoTotal),
  costoDelMetodo: m.costoDelMetodo,
  lineaDeDocumentoDeCompraId: m.lineaDeCompraId ?? null,
  documentoDeCompraId: m.documentoDeCompraId ?? null,
  movimientoDeOrigenId: m.movimientoDeOrigenId ?? null,
  lineaDeOrigenId: m.lineaDeOrigenId ?? null,
  fechaDeCapa: m.fechaDeCapa ?? null,
  montoDeNota: typeof m.montoDeNota === 'bigint' ? deCentavosEnteros(m.montoDeNota) : null,
  saldoCantidad: '0',
  saldoValor: '0',
});

/**
 * El kardex del artículo en PostgreSQL. Las tablas tienen seguridad por empresa (RLS): ninguna consulta filtra por
 * empresa. Los movimientos no llevan alcance por bodega a propósito (el recálculo toca todas las bodegas).
 */
export class AlmacenDelKardexDrizzle implements AlmacenDelKardex {
  /** Candado compartido del cierre y luego uno por artículo, ordenados por id (R-5). */
  async bloquearTodoElKardex(): Promise<void> {
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(${CLAVE_DEL_CANDADO_DEL_CIERRE})`);
  }

  async bloquear(articuloIds: readonly string[]): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.execute(
      sql`select pg_advisory_xact_lock_shared(hashtextextended('inventarios.cierre:' || current_setting('app.empresa_id', true), 0))`,
    );
    for (const id of [...new Set(articuloIds)].sort()) {
      await transaccion.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`inventarios.articulo:${id}`}, 0))`,
      );
    }
  }

  cantidadesApartadas(articuloIds: readonly string[]): Promise<CantidadApartada[]> {
    return cantidadesApartadas(articuloIds);
  }

  async movimientosVigentes(articuloId: string): Promise<MovimientoDelKardex[]> {
    const filas = await transaccionEnCurso()
      .select(columnasConReparto())
      .from(movimientos)
      .where(and(eq(movimientos.articuloId, articuloId), eq(movimientos.vigente, true)))
      .orderBy(asc(movimientos.fecha), asc(movimientos.ordenDelDia), asc(movimientos.secuencia));
    return filas.map(aMovimientoDelKardex);
  }

  async movimientosDelDocumento(documentoId: string): Promise<MovimientoDelKardex[]> {
    const filas = await transaccionEnCurso()
      .select(columnasConReparto())
      .from(movimientos)
      .where(eq(movimientos.documentoId, documentoId))
      .orderBy(asc(movimientos.secuencia));
    return filas.map(aMovimientoDelKardex);
  }

  articuloParaUnError(articuloId: string) {
    return articuloParaUnError(articuloId);
  }

  destinosDeMovimientos(movimientoIds: readonly string[]): Promise<DestinoDeMovimiento[]> {
    return destinosDeMovimientos(movimientoIds);
  }

  async documentosVisibles(documentoIds: readonly string[]): Promise<string[]> {
    if (documentoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(inArray(documentos.id, [...documentoIds]));
    return filas.map((fila) => fila.id);
  }

  repartosPorSalida(articuloId: string): Promise<RepartoPorSalida[]> {
    return repartosPorSalidaDelArticulo(articuloId);
  }

  repartosPorSalidaDelDocumento(documentoId: string): Promise<RepartoPorSalida[]> {
    return repartosPorSalidaDe(documentoId);
  }

  guardarRepartosPorSalida(cambios: CambiosPorSalida): Promise<void> {
    return guardarCambiosPorSalida(cambios);
  }

  async agregarMovimientos(nuevos: readonly NuevoMovimiento[]): Promise<MovimientoDelKardex[]> {
    const agregados: MovimientoDelKardex[] = [];
    for (const tanda of enTandas(nuevos)) {
      const filas = await transaccionEnCurso().insert(movimientos).values(tanda.map(filaNueva)).returning();
      agregados.push(...filas.map((fila) => aMovimientoDelKardex(fila)));
    }
    await agregarRepartosDe(nuevos, agregados);
    return agregados.map((m, indice) => ({ ...m, parteDeReparto: nuevos[indice]!.reparto?.parte ?? null }));
  }

  /** Una sola sentencia por tanda: solo se escriben las filas que cambiaron. */
  async actualizarMovimientos(cambios: readonly CambioDeMovimiento[]): Promise<void> {
    for (const tanda of enTandas(cambios)) {
      const valores = tanda.map(
        (c) =>
          sql`(${c.id}::uuid, ${deCentavosEnteros(c.costoTotal)}::numeric, ${deMillonesimas(c.costoUnitario)}::numeric, ${deDiezmilesimas(c.saldoCantidad)}::numeric, ${deCentavosEnteros(c.saldoValor)}::numeric, ${deCentavosEnteros(c.montoAResultados)}::numeric)`,
      );
      await transaccionEnCurso().execute(sql`
        update inventarios.movimientos as m set
          costo_total = v.costo_total, costo_unitario = v.costo_unitario, saldo_cantidad = v.saldo_cantidad,
          saldo_valor = v.saldo_valor, monto_a_resultados = v.monto_a_resultados, actualizado_en = now(),
          actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
        from (values ${sql.join(valores, sql`, `)})
          as v(id, costo_total, costo_unitario, saldo_cantidad, saldo_valor, monto_a_resultados)
        where m.id = v.id`);
    }
    await sincronizarRepartosDe(cambios.map((c) => c.id));
  }

  async desactivarMovimientosDelDocumento(documentoId: string): Promise<void> {
    await transaccionEnCurso()
      .update(movimientos)
      .set({ vigente: false })
      .where(eq(movimientos.documentoId, documentoId));
  }

  async desactivarMovimiento(movimientoId: string): Promise<void> {
    await transaccionEnCurso().update(movimientos).set({ vigente: false }).where(eq(movimientos.id, movimientoId));
  }

  /** Las capas y sus consumos son derivados: se regeneran desde el kardex (§5.13), sin auditar fila por fila. */
  reemplazarCapas(articuloId: string, derivado: DerivadoDePeps): Promise<void> {
    return reemplazarCapasDelArticulo(articuloId, derivado);
  }

  async guardarSaldo(articuloId: string, saldo: SaldoDelArticulo): Promise<void> {
    const valores = {
      cantidad: deDiezmilesimas(saldo.cantidad),
      valor: deCentavosEnteros(saldo.valor),
      costoPromedio: deMillonesimas(saldo.costoPromedio),
      ultimoMovimientoId: saldo.ultimoMovimientoId,
    };
    await transaccionEnCurso()
      .insert(saldosDeArticulos)
      .values({ empresaId: deLaTransaccion.empresa(), articuloId, ...valores })
      .onConflictDoUpdate({ target: [saldosDeArticulos.empresaId, saldosDeArticulos.articuloId], set: valores });
  }

  agregarRecalculo(recalculo: NuevoRecalculo): Promise<string> {
    return agregarRastroDeRecalculo(recalculo);
  }

  async articulosConEntradasSinDocumento(
    articuloIds: readonly string[],
    { desde, hasta }: { desde: string; hasta: string },
  ): Promise<string[]> {
    if (articuloIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .selectDistinct({ articuloId: movimientos.articuloId })
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          inArray(movimientos.articuloId, [...articuloIds]),
          eq(movimientos.vigente, true),
          eq(documentos.clase, 'entrada_manual'),
          between(movimientos.fecha, desde, hasta),
        ),
      )
      .orderBy(asc(movimientos.articuloId));
    return filas.map((fila) => fila.articuloId);
  }

  async articulosConMovimientosDesde(fecha: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ articuloId: movimientos.articuloId })
      .from(movimientos)
      .where(and(eq(movimientos.vigente, true), gte(movimientos.fecha, fecha)))
      .orderBy(asc(movimientos.articuloId));
    return filas.map((fila) => fila.articuloId);
  }
}
