import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { existenciasDelMostrador } from './existencias-del-mostrador.drizzle.js';
import type { LecturasDeInventarios, SalidaGuardadaDeVenta } from '../../aplicacion/puertos/puertos-de-descarga.js';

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

  /** Los movimientos de una salida van en negativo y en el orden en que se pidieron. */
  async salida(documentoId: string): Promise<SalidaGuardadaDeVenta | null> {
    const filas = await transaccionEnCurso()
      .select({ id: movimientos.id, cantidad: movimientos.cantidad })
      .from(movimientos)
      .where(eq(movimientos.documentoId, documentoId))
      .orderBy(asc(movimientos.secuencia));
    if (filas.length === 0) return null;
    return {
      renglones: filas.map((fila) => ({ movimientoDeSalidaId: fila.id, cantidad: fila.cantidad.replace('-', '') })),
    };
  }
}
