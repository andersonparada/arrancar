import pg from 'pg';
import { expect } from 'vitest';
import { configuracion } from '../../configuracion.js';
import { comoPropietario } from './consultas-de-propietario.js';

type Respuesta = { estado: number; cuerpo: any };

/** Cuántas transacciones esperan el candado del dinero guardado de la empresa. */
async function esperandoElDinero(empresaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_locks l
       join pg_database d on d.oid = l.database and d.datname = current_database()
      where l.locktype = 'advisory' and not l.granted
        and ((l.classid::bigint << 32) | l.objid::bigint)
          = hashtextextended('cuentas-por-cobrar.dinero-guardado:' || $1::text, 0)`,
    [empresaId],
  );
  return fila!.n;
}

/**
 * Hace de salida a medias: tiene el candado del dinero y después quiere el de contabilizar. La operación debe estar
 * esperando el primero sin tener el segundo.
 */
export async function cruzarConUnaSalida(empresaId: string, operacion: () => Promise<Respuesta>): Promise<void> {
  const salida = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await salida.connect();
  try {
    await salida.query('begin');
    await salida.query(`select pg_advisory_xact_lock(hashtextextended($1::text, 0))`, [
      `cuentas-por-cobrar.dinero-guardado:${empresaId}`,
    ]);
    const enCurso = operacion().then((respuesta) => respuesta);
    await expect.poll(() => esperandoElDinero(empresaId), { timeout: 10_000 }).toBe(1);
    const contabilizar = await salida.query<{ libre: boolean }>(
      `select pg_try_advisory_xact_lock(hashtextextended($1::text, 0)) as libre`,
      [`contabilidad.contabilizar:${empresaId}`],
    );
    await salida.query('commit');

    expect(contabilizar.rows[0]!.libre).toBe(true);
    const respuesta = await enCurso;
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  } finally {
    await salida.end();
  }
}
