import { eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AccesoACajas, ReferenciasDeNumeracion } from '../../aplicacion/puertos/puertos-de-numeraciones.js';
import { accesosACajas } from './accesos-a-cajas.tablas.js';
import { cajas } from './cajas.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';

/** Las cajas que se ven y las que el usuario tiene asignadas, con la seguridad de la transacción en curso. */
export class AccesoACajasDrizzle implements AccesoACajas {
  async existe(cajaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ id: cajas.id }).from(cajas).where(eq(cajas.id, cajaId));
    return fila !== undefined;
  }

  async asignadasA(usuarioId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ cajaId: accesosACajas.cajaId })
      .from(accesosACajas)
      .where(eq(accesosACajas.usuarioId, usuarioId));
    return filas.map((fila) => fila.cajaId);
  }

  /** Cuántas de estas cajas existen y se ven. */
  async cuantasExisten(ids: readonly string[]): Promise<number> {
    return (await this.visibles(ids)).length;
  }

  /** Cuáles de estas cajas existen y se ven con el alcance de quien consulta. */
  async visibles(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ id: cajas.id })
      .from(cajas)
      .where(inArray(cajas.id, [...ids]));
    return filas.map((fila) => fila.id);
  }
}

/** Lo que una numeración necesita saber de las formas de venta. */
export class ReferenciasDeNumeracionDrizzle implements ReferenciasDeNumeracion {
  async claseDeForma(formaId: string): Promise<'control' | 'formal' | null> {
    const [fila] = await transaccionEnCurso()
      .select({ clase: formasDeVenta.clase })
      .from(formasDeVenta)
      .where(eq(formasDeVenta.id, formaId));
    return fila?.clase ?? null;
  }
}
