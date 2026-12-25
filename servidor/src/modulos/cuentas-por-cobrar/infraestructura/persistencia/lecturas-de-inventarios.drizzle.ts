import { asc, eq, inArray } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../../core/configuracion/contexto.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { existenciasDeArticulos, existenciasDelMostrador } from './existencias-del-mostrador.drizzle.js';
import type {
  LecturasDeInventarios,
  LoteDeVenta,
  SalidaGuardadaDeVenta,
} from '../../aplicacion/puertos/puertos-de-descarga.js';

/** Solo lee tablas de Inventarios, con la seguridad por bodega de la transacción: lo que no se ve, no existe. */
export class LecturasDeInventariosDrizzle implements LecturasDeInventarios {
  async veLaBodega(bodegaId: string): Promise<boolean> {
    return (await this.bodega(bodegaId)) !== null;
  }

  async bodega(bodegaId: string): Promise<{ id: string; nombre: string } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: bodegas.id, nombre: bodegas.nombre })
      .from(bodegas)
      .where(eq(bodegas.id, bodegaId));
    return fila ?? null;
  }

  existenciasParaVender = existenciasDelMostrador;

  existenciasDe = existenciasDeArticulos;

  async lotes(ids: readonly string[]): Promise<LoteDeVenta[]> {
    return transaccionEnCurso()
      .select({ id: lotes.id, codigo: lotes.codigo, fechaDeVencimiento: lotes.fechaDeVencimiento })
      .from(lotes)
      .where(inArray(lotes.id, [...ids]));
  }

  diasDeAvisoDeVencimiento({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('inventarios.vencimientos.dias_de_aviso', { cuentaId, empresaId });
  }

  /** Los movimientos de una salida van en negativo y en el orden en que se pidieron. */
  async salida(documentoId: string): Promise<SalidaGuardadaDeVenta | null> {
    const filas = await transaccionEnCurso()
      .select({ id: movimientos.id, cantidad: movimientos.cantidad, fecha: movimientos.fecha })
      .from(movimientos)
      // Con las bodegas a la vista de quien opera: la seguridad por bodega decide si la salida se puede devolver.
      .innerJoin(bodegas, eq(bodegas.id, movimientos.bodegaId))
      .where(eq(movimientos.documentoId, documentoId))
      .orderBy(asc(movimientos.secuencia));
    if (filas.length === 0) return null;
    return {
      fecha: filas[0]!.fecha,
      renglones: filas.map((fila) => ({ movimientoDeSalidaId: fila.id, cantidad: fila.cantidad.replace('-', '') })),
    };
  }
}
