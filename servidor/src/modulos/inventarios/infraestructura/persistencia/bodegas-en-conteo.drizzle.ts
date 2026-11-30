import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BodegasEnConteo } from '../../aplicacion/puertos/entorno-del-kardex.js';
import { BodegaEnConteo } from '../../dominio/errores-de-conteo.js';
import { claveDelCandadoDeLaBodega } from './candado-de-la-bodega.js';

/**
 * Pregunta con la función `inventarios.bodega_en_conteo` (migración 0015), que no depende del alcance de bodegas del
 * usuario: una bodega en conteo bloquea a todos. Antes toma el candado compartido de la bodega, que el conteo toma
 * exclusivo al abrirse.
 */
export class BodegasEnConteoEnLaBase implements BodegasEnConteo {
  async exigirLibre(bodegaId: string): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.execute(sql`select pg_advisory_xact_lock_shared(${claveDelCandadoDeLaBodega(bodegaId)})`);
    const { rows } = await transaccion.execute<{ en_conteo: boolean }>(
      sql`select inventarios.bodega_en_conteo(${bodegaId}::uuid) as en_conteo`,
    );
    if (rows[0]?.en_conteo) throw new BodegaEnConteo();
  }
}
