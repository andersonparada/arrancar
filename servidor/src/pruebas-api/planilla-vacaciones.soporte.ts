import pg from 'pg';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

export type Respuesta = { estado: number; cuerpo: any };

/** Espera a que alguna transacción de esta base quede detenida por un candado. */
async function hastaQueEspere(): Promise<void> {
  for (let intento = 0; intento < 200; intento++) {
    const [fila] = await comoPropietario<{ n: number }>(
      `select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
      [],
    );
    if (fila!.n > 0) return;
    await new Promise((listo) => setTimeout(listo, 50));
  }
  throw new Error('La operación no esperó el candado de la persona');
}

interface Cruce {
  empresaId: string;
  trabajadorId: string;
  /** Lo que la otra transacción escribe antes de confirmar. */
  cambio: string;
  parametros: unknown[];
}

/** Hace de otra solicitud: tiene el candado de la persona y confirma cuando la operación ya espera por él. */
export async function cruzarConElCandado(operacion: () => Promise<Respuesta>, cruce: Cruce): Promise<Respuesta> {
  const otra = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await otra.connect();
  try {
    await otra.query('begin');
    await otra.query(`select id from planilla.trabajadores where id = $1 for no key update`, [cruce.trabajadorId]);
    const pendiente = operacion();
    await hastaQueEspere();
    await otra.query(`select set_config('app.empresa_id', $1, true)`, [cruce.empresaId]);
    await otra.query(cruce.cambio, cruce.parametros);
    await otra.query('commit');
    return await pendiente;
  } finally {
    await otra.end();
  }
}
