import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturasDeCierreDeCarga } from '../../aplicacion/puertos/lecturas-de-cierre-de-carga.js';

/** Lee por una función de la empresa activa (`ganaderia.cabezas_sin_peso_al_alta`): cuenta todas las fincas. */
export class LecturasDeCierreDeCargaDrizzle implements LecturasDeCierreDeCarga {
  async sinPesoAlAlta(corte: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantas: number }>(
      sql`select ganaderia.cabezas_sin_peso_al_alta(${corte}::date) as cuantas`,
    );
    return rows[0]?.cuantas ?? 0;
  }
}
