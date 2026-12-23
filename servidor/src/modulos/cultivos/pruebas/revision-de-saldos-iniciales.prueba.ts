/**
 * Prueba de integración contra PostgreSQL de `cultivos.revision_de_saldos_iniciales` (CU-9d (c), casos 27 a 29). Cada
 * caso inserta sus filas como dueño, sin llaves foráneas, y lo deshace al terminar.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { migrarModulos } from '../../core/base-datos/migrador.js';
import { definicionesModulos } from '../../indice.js';
import { anulada, asignacion, ciclo, usarRegistrosDe, type Fila } from './registros-con-costo.soporte.js';

const INICIO = '2027-01-01';

let conexion: pg.Client;

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
});

afterAll(async () => {
  await conexion.end();
});

beforeEach(async () => {
  const empresa = randomUUID();
  await conexion.query('begin');
  await conexion.query('set local session_replication_role = replica');
  await conexion.query(`select set_config('app.empresa_id', $1, true)`, [empresa]);
  usarRegistrosDe(conexion, empresa);
});

afterEach(async () => {
  await conexion.query('rollback');
});

/** Lo que la revisión lista, como `[hallazgo, registro, cantidad, corte]`. */
async function revision(): Promise<unknown[]> {
  const { rows } = await conexion.query(
    `select hallazgo, registro_id, cantidad, corte::text as corte
       from cultivos.revision_de_saldos_iniciales($1::date) order by hallazgo, registro_id`,
    [INICIO],
  );
  return rows.map(({ hallazgo, registro_id, cantidad, corte }) => [hallazgo, registro_id, cantidad, corte]);
}

/** Una compra del 20/12/2026 (o de la fecha dada) asignada al ciclo, o a la bolsa de la localidad. */
const compra = (destino: Fila, delOrigen = '2026-12-20') => asignacion('compra', { fecha: INICIO, delOrigen }, destino);

const conSaldo = (localidadId: string, cambios: Fila = {}) =>
  ciclo({ localidad_id: localidadId, saldo_inicial_en: '2026-12-31', estado: 'en_curso', ...cambios });

describe('las compras anteriores en la revisión de los saldos iniciales', () => {
  it('no cuenta la compra anulada ni la del inicio en adelante', async () => {
    const localidad = randomUUID();
    const id = await conSaldo(localidad);
    const destino = { ciclo_id: id, localidad_id: localidad };
    await compra(destino);
    await compra(destino);
    await compra({ ...destino, ...anulada() });
    await compra(destino, '2027-01-05');

    expect(await revision()).toEqual([['compras_en_ciclo', id, 2, null]]);
  });

  it('sale el ciclo sin saldo nacido de una división en una localidad con saldos, y no el que no nació de una', async () => {
    const localidad = randomUUID();
    await conSaldo(localidad);
    const nacido = await ciclo({ localidad_id: localidad, dividido_de_ciclo_id: randomUUID() });
    const otro = await ciclo({ localidad_id: localidad });
    await compra({ ciclo_id: nacido, localidad_id: localidad });
    await compra({ ciclo_id: otro, localidad_id: localidad });

    expect(await revision()).toEqual([['compras_en_ciclo', nacido, 1, null]]);
  });

  it('sale la bolsa común de una localidad con saldos y no la de una sin saldos', async () => {
    const [con, sin] = [randomUUID(), randomUUID()];
    await conSaldo(con);
    await ciclo({ localidad_id: sin });
    const dividido = await ciclo({ localidad_id: sin, dividido_de_ciclo_id: randomUUID() });
    await compra({ localidad_id: con });
    await compra({ localidad_id: sin });
    await compra({ ciclo_id: dividido, localidad_id: sin });

    expect(await revision()).toEqual([['compras_en_bolsa', con, 1, null]]);
  });
});

describe('el corte distinto del día anterior al inicio', () => {
  it('sale también en un ciclo cerrado; no en el anulado ni en el del día anterior', async () => {
    const corte = { saldo_inicial_en: '2026-12-15' };
    const localidad = randomUUID();
    const cerrado = await conSaldo(localidad, { ...corte, estado: 'cerrado', fecha_de_cierre: '2027-01-15' });
    await conSaldo(localidad, { ...corte, ...anulada(), estado: 'anulado' });
    await conSaldo(localidad);

    expect(await revision()).toEqual([['corte_distinto', cerrado, null, '2026-12-15']]);
  });
});
