import pg from 'pg';
import { expect } from 'vitest';
import { configuracion } from '../../configuracion.js';
import { comoPropietario } from './consultas-de-propietario.js';

/** Cuántas sesiones de esta base esperan un candado o una fila. */
async function esperando(): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(distinct l.pid)::int as n from pg_locks l
       join pg_stat_activity a on a.pid = l.pid
      where not l.granted and a.datname = current_database()`,
    [],
  );
  return fila!.n;
}

export interface Retencion {
  /** Espera a que haya esa cantidad de solicitudes detenidas. */
  detenidas(cuantas: number): Promise<void>;
  soltar(): Promise<void>;
}

/**
 * Deja retenido desde otra conexión lo que bloquee la consulta (`select … for update` o un candado), para cruzar
 * solicitudes en un orden fijo. Hay que soltar antes del `lock_timeout` de la aplicación (5 s).
 */
export async function reteniendo(consulta: string, parametros: unknown[]): Promise<Retencion> {
  const otra = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await otra.connect();
  await otra.query('begin');
  await otra.query(consulta, parametros);
  let abierta = true;
  return {
    detenidas: (cuantas) => expect.poll(esperando, { timeout: 4_000, interval: 20 }).toBe(cuantas),
    async soltar() {
      if (!abierta) return;
      abierta = false;
      await otra.query('commit');
      await otra.end();
    },
  };
}

export const ventaDeGanadoRetenida = (ventaId: string) =>
  reteniendo('select 1 from ganaderia.ventas where id = $1 for update', [ventaId]);
