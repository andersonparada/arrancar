import { sql, type SQL } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CabidaDeMovimientos } from '../../aplicacion/puertos/puertos-de-castigos.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { desdeCuando, estadoAlCorte, saldoSql } from './saldos.sql.js';

/** Los días de `desde` a `hoy`, cada uno como `t.dia`, para evaluar en él las condiciones del saldo al corte. */
const dias = (desde: SQL, hoy: string): SQL =>
  sql`cross join lateral (select g::date as dia from generate_series(${desde}, ${hoy}::date, interval '1 day') g) t`;

const DIA = sql.raw('t.dia');

/** El día siguiente al último en que **no** cabía; `null` si cupo todos los días. */
async function despuesDelUltimo(consulta: SQL): Promise<string | null> {
  const { rows } = await transaccionEnCurso().execute<{ dia: string | null }>(
    sql`select (max(t.dia) + 1)::text as dia ${consulta}`,
  );
  return rows[0]?.dia ?? null;
}

/** Recorre día por día con las mismas condiciones de `saldos.sql.ts`, para no diferir nunca de un corte. */
export class CabidaDeMovimientosDrizzle implements CabidaDeMovimientos {
  enElCargo(cargoId: string, montoCentavos: number, hoy: string): Promise<string | null> {
    return despuesDelUltimo(sql`from ${documentos} ${dias(desdeCuando, hoy)}
      where ${documentos.id} = ${cargoId} and ${saldoSql(DIA)} < ${deCentavos(montoCentavos)}::numeric`);
  }

  enElCastigo(castigoId: string, montoCentavos: number, hoy: string): Promise<string | null> {
    const recuperado = sql`coalesce((select sum(a.monto) from cuentas_por_cobrar.recuperaciones a
      where a.castigo_id = k.id and ${estadoAlCorte('a', DIA)}), 0)`;
    return despuesDelUltimo(sql`from cuentas_por_cobrar.castigos k ${dias(sql`k.fecha`, hoy)}
      where k.id = ${castigoId} and ${recuperado} + ${deCentavos(montoCentavos)}::numeric > k.monto`);
  }
}
