/** PL-EMB-1: muchas líneas de recibo de golpe, y cuántas lee la medición del saldo de una orden. */
import pg from 'pg';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

const CERROJO = 'planilla.lineas_de_recibo';

/** Copias de una línea ya aprobada: solo el dueño, sin el disparador que protege la planilla cerrada. */
export async function clonarLineas(
  lineaId: string,
  { descuentoId, monto, cuantas }: { descuentoId: string; monto: string; cuantas: number },
): Promise<string[]> {
  await comoPropietario(`alter table ${CERROJO} disable trigger proteger_planilla_cerrada`, []);
  try {
    const filas = await comoPropietario<{ id: string }>(
      `insert into planilla.lineas_de_recibo
       select copia.* from planilla.lineas_de_recibo l, generate_series(1, $4::int) g,
         lateral jsonb_populate_record(l, jsonb_build_object(
           'id', gen_random_uuid(), 'descuento_programado_id', $2::uuid, 'monto', $3::numeric, 'vuelta', g)) copia
        where l.id = $1
       returning id`,
      [lineaId, descuentoId, monto, cuantas],
    );
    return filas.map(({ id }) => id);
  } finally {
    await comoPropietario(`alter table ${CERROJO} enable trigger proteger_planilla_cerrada`, []);
    await comoPropietario(`analyze ${CERROJO}`, []);
  }
}

/** Filas de `lineas_de_recibo` que toca, en su propia transacción, medir el saldo de una orden. */
export async function lineasLeidasAlMedir(empresaId: string, descuentoId: string): Promise<number> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(`select set_config('app.empresa_id', $1, true)`, [empresaId]);
    await conexion.query(`select planilla.menor_sin_entregar_desde($1, '2026-01-01')`, [descuentoId]);
    const { rows } = await conexion.query<{ leidas: string }>(
      `select coalesce(seq_tup_read, 0) + coalesce(idx_tup_fetch, 0) as leidas from pg_stat_xact_user_tables
        where schemaname = 'planilla' and relname = 'lineas_de_recibo'`,
    );
    await conexion.query('rollback');
    return Number(rows[0]!.leidas);
  } finally {
    await conexion.end();
  }
}
