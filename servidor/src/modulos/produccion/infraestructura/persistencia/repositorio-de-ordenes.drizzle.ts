import { eq, sql } from 'drizzle-orm';
import { violoLaUnicidadDe } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsumoGuardado,
  Orden,
  OrdenPorAgregar,
  RepositorioDeOrdenes,
} from '../../aplicacion/puertos/repositorio-de-ordenes.js';
import { aCantidad, deCantidad } from '../../dominio/decimales.js';
import { ClaveDeCapturaRepetida } from '../../aplicacion/errores.js';
import { consumosDeOrden, perdidasDeOrden } from './consumos.tablas.js';
import { ordenes } from './ordenes.tablas.js';

type Anulacion = Parameters<RepositorioDeOrdenes['anular']>[1];
type FilaDeConsumo = typeof consumosDeOrden.$inferSelect;

const aOrden = (fila: typeof ordenes.$inferSelect): Orden => {
  const { empresaId: _e, creadoEn: _c, actualizadoEn: _a, creadoPor: _cp, actualizadoPor: _ap, ...resto } = fila;
  const { fechaDeAnulacion: _f, anuladoEn: _en, anuladoPor: _por, motivoDeAnulacion: _m, ...orden } = resto;
  return {
    ...orden,
    cantidadProducida: orden.cantidadProducida ?? '0',
    costoDeInsumos: orden.costoDeInsumos ?? '0',
    costoTotal: orden.costoTotal ?? '0',
    costoEsperado: orden.costoEsperado ?? '0',
  };
};

const aConsumo = (fila: FilaDeConsumo): ConsumoGuardado => ({
  ...{ renglonId: fila.renglonId, articuloId: fila.articuloId, unidadId: fila.unidadId, loteId: fila.loteId },
  esperada: aCantidad(fila.cantidadEsperada),
  usada: aCantidad(fila.cantidadUsada),
  perdida: aCantidad(fila.cantidadPerdida),
  causa: null,
  ...{ nota: fila.nota, diferenciaConfirmada: fila.diferenciaConfirmada },
  ...{ costo: fila.costo, movimientoId: fila.movimientoId },
});

const filaDeConsumo = (consumo: ConsumoGuardado, ordenId: string, empresaId: string) => {
  const { esperada, usada, perdida, causa: _causa, ...resto } = consumo;
  return {
    ...resto,
    ...{ ordenId, empresaId },
    cantidadEsperada: deCantidad(esperada),
    cantidadUsada: deCantidad(usada),
    cantidadPerdida: deCantidad(perdida),
  };
};

export class RepositorioDeOrdenesDrizzle implements RepositorioDeOrdenes {
  async bloquearClave(empresaId: string, clave: string): Promise<void> {
    const llave = `produccion.captura:${empresaId}:${clave}`;
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(${llave}, 0))`);
  }

  async porClave(clave: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: ordenes.id, huellaDeCaptura: ordenes.huellaDeCaptura })
      .from(ordenes)
      .where(eq(ordenes.claveDeCaptura, clave));
    return fila ?? null;
  }

  async agregar({ orden, consumos, ajusteIds }: OrdenPorAgregar, empresaId: string): Promise<void> {
    const transaccion = transaccionEnCurso();
    try {
      await transaccion.insert(ordenes).values({ ...orden, empresaId });
    } catch (error) {
      if (violoLaUnicidadDe(error, 'ordenes_clave_unica')) throw new ClaveDeCapturaRepetida();
      throw error;
    }
    if (consumos.length) {
      const filas = consumos.map((consumo) => filaDeConsumo(consumo, orden.id, empresaId));
      await transaccion.insert(consumosDeOrden).values(filas);
    }
    if (ajusteIds.length) {
      const filas = ajusteIds.map((ajusteId) => ({ ajusteId, ordenId: orden.id, empresaId }));
      await transaccion.insert(perdidasDeOrden).values(filas);
    }
  }

  /** `no key update`: anotar una diferencia toma `key share` sobre el lote y no debe cruzarse con anularlo. */
  async bloquear(id: string): Promise<OrdenPorAgregar | null> {
    const transaccion = transaccionEnCurso();
    const [fila] = await transaccion.select().from(ordenes).where(eq(ordenes.id, id)).for('no key update');
    if (!fila) return null;
    const consumos = await transaccion.select().from(consumosDeOrden).where(eq(consumosDeOrden.ordenId, id));
    const perdidas = await transaccion.select().from(perdidasDeOrden).where(eq(perdidasDeOrden.ordenId, id));
    return { orden: aOrden(fila), consumos: consumos.map(aConsumo), ajusteIds: perdidas.map((p) => p.ajusteId) };
  }

  async anular(id: string, { usuarioId, motivo, fecha }: Anulacion): Promise<void> {
    await transaccionEnCurso()
      .update(ordenes)
      .set({
        estado: 'anulada',
        fechaDeAnulacion: fecha,
        anuladoEn: new Date(),
        anuladoPor: usuarioId,
        motivoDeAnulacion: motivo,
      })
      .where(eq(ordenes.id, id));
  }
}
