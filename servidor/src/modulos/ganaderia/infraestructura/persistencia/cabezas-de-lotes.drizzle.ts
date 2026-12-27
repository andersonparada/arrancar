import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CabezasDeLotes,
  ExistenciaDeLote,
  MovimientoDeCabezasDeLote,
} from '../../aplicacion/puertos/cabezas-de-lotes.js';

/**
 * Lee las funciones `security definer` de los lotes, que devuelven toda la empresa. El cruce con `empresas.localidades`,
 * que corre con la seguridad por filas de quien consulta, deja solo las fincas que ve: **no leer las funciones sin él**.
 */
export class CabezasDeLotesDrizzle implements CabezasDeLotes {
  async existenciasEn(fecha: string): Promise<ExistenciaDeLote[]> {
    const { rows } = await transaccionEnCurso().execute<ExistenciaDeLote & Record<string, unknown>>(sql`
      select f.localidad_id as "localidadId", f.lote_id as "loteId", f.especie, f.categoria, f.finalidad, f.propiedad,
             f.porcentaje_propio as "porcentajePropio", f.cabezas
        from ganaderia.cabezas_de_lotes_en_fecha(${fecha}::date) f
        join empresas.localidades l on l.id = f.localidad_id`);
    return rows;
  }

  async movimientosEntre(desde: string, hasta: string): Promise<MovimientoDeCabezasDeLote[]> {
    const { rows } = await transaccionEnCurso().execute<MovimientoDeCabezasDeLote & Record<string, unknown>>(sql`
      select f.tipo, f.fecha::text as fecha, f.localidad_id as "localidadId", f.lote_id as "loteId", f.especie,
             f.categoria, f.propiedad, f.causa, f.cabezas
        from ganaderia.movimientos_de_lotes(${desde}::date, ${hasta}::date) f
        join empresas.localidades l on l.id = f.localidad_id`);
    return rows;
  }
}
