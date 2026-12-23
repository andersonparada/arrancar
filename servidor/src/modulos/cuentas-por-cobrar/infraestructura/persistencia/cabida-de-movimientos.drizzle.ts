import { sql, type SQL } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CabidaDeMovimientos } from '../../aplicacion/puertos/puertos-de-castigos.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { desdeCuando, diasDeCambioDelCargo, diasDeCambioDelCastigo, estadoAlCorte, saldoSql } from './saldos.sql.js';

const DIA = sql.raw('t.dia');

interface Recorrido {
  /** Los días en que cambia el saldo (columna `dia`); entre uno y el siguiente es constante. */
  dias: SQL;
  /** La tabla de la que sale lo que se mide. */
  de: SQL;
  desde: SQL;
  hoy: string;
  /** Cuándo el monto **no** cabe en el día `t.dia`. */
  noCabe: SQL;
}

/**
 * La siguiente fecha de cambio después del último día en que el monto no cabe; mañana si no hay otra, y `null` si cupo
 * siempre. Solo se evalúan los días de cambio: el costo depende de los movimientos y no de la antigüedad.
 */
async function siguienteAlUltimo({ dias, de, desde, hoy, noCabe }: Recorrido): Promise<string | null> {
  const { rows } = await transaccionEnCurso().execute<{ dia: string }>(sql`
    with cambios as materialized (select distinct c.dia from (${dias}) c where c.dia is not null)
    select coalesce(t.siguiente, ${hoy}::date + 1)::text as dia
    from ${de}
    cross join lateral (select c.dia, lead(c.dia) over (order by c.dia) as siguiente from cambios c
      where c.dia between ${desde} and ${hoy}::date) t
    where ${noCabe}
    order by t.dia desc limit 1`);
  return rows[0]?.dia ?? null;
}

/** Evalúa las mismas condiciones de `saldos.sql.ts`, para no diferir nunca de un corte. */
export class CabidaDeMovimientosDrizzle implements CabidaDeMovimientos {
  enElCargo(cargoId: string, montoCentavos: number, hoy: string): Promise<string | null> {
    return siguienteAlUltimo({
      dias: diasDeCambioDelCargo(cargoId),
      de: sql`${documentos}`,
      desde: desdeCuando,
      hoy,
      noCabe: sql`${documentos.id} = ${cargoId} and ${saldoSql(DIA)} < ${deCentavos(montoCentavos)}::numeric`,
    });
  }

  enElCastigo(castigoId: string, montoCentavos: number, hoy: string): Promise<string | null> {
    const recuperado = sql`coalesce((select sum(a.monto) from cuentas_por_cobrar.recuperaciones a
      where a.castigo_id = k.id and ${estadoAlCorte('a', DIA)}), 0)`;
    return siguienteAlUltimo({
      dias: diasDeCambioDelCastigo(castigoId),
      de: sql`cuentas_por_cobrar.castigos k`,
      desde: sql`k.fecha`,
      hoy,
      noCabe: sql`k.id = ${castigoId} and ${recuperado} + ${deCentavos(montoCentavos)}::numeric > k.monto`,
    });
  }
}
