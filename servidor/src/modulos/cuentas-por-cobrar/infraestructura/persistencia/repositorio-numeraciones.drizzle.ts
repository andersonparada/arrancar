import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DestinoDeNumeracion, RepositorioNumeraciones } from '../../aplicacion/puertos/puertos-de-numeraciones.js';
import type { NumeracionDeControl, NumeracionId } from '../../dominio/numeracion-de-control.js';
import { mapeadorDeNumeracion } from './numeracion-de-control.mapeador.js';
import { numeracionesDeControl as numeraciones } from './numeraciones-de-control.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioNumeracionesDrizzle implements RepositorioNumeraciones {
  async buscarParaActualizar(id: NumeracionId): Promise<NumeracionDeControl | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(numeraciones)
      .where(eq(numeraciones.id, id.valor))
      .for('update');
    return fila ? mapeadorDeNumeracion.aEntidad(fila) : null;
  }

  async agregar(numeracion: NumeracionDeControl): Promise<void> {
    await transaccionEnCurso().insert(numeraciones).values(mapeadorDeNumeracion.aFila(numeracion));
  }

  /** Solo se escriben las columnas que la base deja actualizar: nombre, prefijo, caja y si está activa. */
  async guardar(numeracion: NumeracionDeControl): Promise<void> {
    const { nombre, prefijo, cajaId, activa } = numeracion.instantanea();
    await transaccionEnCurso()
      .update(numeraciones)
      .set({ nombre, prefijo, cajaId, activa })
      .where(eq(numeraciones.id, numeracion.id.valor));
  }

  async eliminar(numeracion: NumeracionDeControl): Promise<void> {
    await transaccionEnCurso().delete(numeraciones).where(eq(numeraciones.id, numeracion.id.valor));
  }

  async existePrefijo(prefijo: string, exceptoId: NumeracionId | null): Promise<boolean> {
    const otra = exceptoId ? ne(numeraciones.id, exceptoId.valor) : undefined;
    const [fila] = await transaccionEnCurso()
      .select({ id: numeraciones.id })
      .from(numeraciones)
      .where(and(eq(numeraciones.prefijo, prefijo), otra))
      .limit(1);
    return fila !== undefined;
  }

  async hayActiva(
    { documento, formaId, cajaId }: DestinoDeNumeracion,
    exceptoId: NumeracionId | null,
  ): Promise<boolean> {
    const otra = exceptoId ? ne(numeraciones.id, exceptoId.valor) : undefined;
    const [fila] = await transaccionEnCurso()
      .select({ id: numeraciones.id })
      .from(numeraciones)
      .where(
        and(
          eq(numeraciones.documento, documento),
          eq(numeraciones.activa, true),
          formaId ? eq(numeraciones.formaId, formaId) : isNull(numeraciones.formaId),
          cajaId ? eq(numeraciones.cajaId, cajaId) : isNull(numeraciones.cajaId),
          otra,
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async enUso(id: NumeracionId): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ en_uso: boolean }>(
      sql`select cuentas_por_cobrar.numeracion_en_uso(${id.valor}::uuid) as en_uso`,
    );
    return rows[0]?.en_uso === true;
  }

  async deLaForma(formaId: string): Promise<NumeracionDeControl[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(numeraciones)
      .where(eq(numeraciones.formaId, formaId))
      .for('update');
    return filas.map((fila) => mapeadorDeNumeracion.aEntidad(fila));
  }
}
