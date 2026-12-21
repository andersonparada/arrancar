import { desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeProtecciones } from '../../aplicacion/puertos/puertos-de-proteccion-de-maternidad.js';
import type { ProteccionDeMaternidad } from '../../dominio/proteccion-de-maternidad.js';
import { mapeadorDeProteccion } from './proteccion-de-maternidad.mapeador.js';
import { proteccionesDeMaternidad } from './protecciones-de-maternidad.tablas.js';

/**
 * Abre la tabla solo mientras corre `accion` (`app.datos_sensibles`, política restrictiva de la tabla) y la vuelve a cerrar:
 * una consulta ajena de la misma transacción no ve filas. La cierra también si `accion` falla (por ejemplo en un punto de
 * guardado o con un error del mapeador que quien llama atrapa), salvo que la transacción ya esté abortada: ahí se deshace
 * y con ella la variable.
 */
export async function conDatosSensibles<T>(accion: () => Promise<T>): Promise<T> {
  const transaccion = transaccionEnCurso();
  await transaccion.execute(sql`select set_config('app.datos_sensibles', 'si', true)`);
  try {
    return await accion();
  } finally {
    await cerrarDatosSensibles(transaccion);
  }
}

/** Cierra la tabla; si la transacción está abortada no se puede ejecutar nada y no hace falta (el rollback la limpia). */
async function cerrarDatosSensibles(transaccion: ReturnType<typeof transaccionEnCurso>): Promise<void> {
  try {
    await transaccion.execute(sql`select set_config('app.datos_sensibles', '', true)`);
  } catch {
    // transacción abortada: PostgreSQL rechaza todo hasta el rollback, que borra la variable
  }
}

/** La tabla tiene seguridad por empresa, localidad y grupo (RLS) y la restrictiva de datos sensibles. */
export class RepositorioDeProteccionesDrizzle implements RepositorioDeProtecciones {
  buscar(id: string): Promise<ProteccionDeMaternidad | null> {
    return conDatosSensibles(async () => {
      const [fila] = await transaccionEnCurso()
        .select()
        .from(proteccionesDeMaternidad)
        .where(eq(proteccionesDeMaternidad.id, id));
      return fila ? mapeadorDeProteccion.aEntidad(fila) : null;
    });
  }

  deLaPersona(trabajadorId: string): Promise<ProteccionDeMaternidad[]> {
    return conDatosSensibles(async () => {
      const filas = await transaccionEnCurso()
        .select()
        .from(proteccionesDeMaternidad)
        .where(eq(proteccionesDeMaternidad.trabajadorId, trabajadorId))
        .orderBy(desc(proteccionesDeMaternidad.fechaDeAviso));
      return filas.map((fila) => mapeadorDeProteccion.aEntidad(fila));
    });
  }

  agregar(proteccion: ProteccionDeMaternidad): Promise<void> {
    return conDatosSensibles(async () => {
      await transaccionEnCurso().insert(proteccionesDeMaternidad).values(mapeadorDeProteccion.aFila(proteccion));
    });
  }

  guardar(proteccion: ProteccionDeMaternidad): Promise<void> {
    return conDatosSensibles(async () => {
      await transaccionEnCurso()
        .update(proteccionesDeMaternidad)
        .set(mapeadorDeProteccion.aCambios(proteccion))
        .where(eq(proteccionesDeMaternidad.id, proteccion.id.valor));
    });
  }
}
