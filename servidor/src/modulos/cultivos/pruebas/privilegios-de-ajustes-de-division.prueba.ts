/**
 * Prueba de integración contra PostgreSQL: los ajustes de una división (CU-6e) solo los escribe la función
 * `security definer` del reparto; `arrancar_app` nunca debe poder escribirlos ni cambiar la política del costo tardío.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { migrarModulos } from '../../core/base-datos/migrador.js';
import { definicionesModulos } from '../../indice.js';

let conexion: pg.Client;

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
});

afterAll(async () => {
  await conexion.end();
});

const consultar = async (sql: string, parametros: string[]) =>
  (await conexion.query<{ ok: boolean }>(sql, parametros)).rows[0]!.ok;

describe('ajustes de una división', () => {
  it.each(['ajustes_de_division', 'renglones_de_ajuste_de_division'])(
    '%s no admite insert, update ni delete',
    async (tabla) => {
      const sql = `select has_table_privilege('arrancar_app', $1, $2) as ok`;
      for (const privilegio of ['INSERT', 'UPDATE', 'DELETE'])
        expect(await consultar(sql, [`cultivos.${tabla}`, privilegio]), `${tabla} ${privilegio}`).toBe(false);
    },
  );

  it('la política del costo tardío no se puede cambiar una vez fijada', async () => {
    const sql = `select has_column_privilege('arrancar_app', 'cultivos.divisiones_de_ciclo', $1, 'UPDATE') as ok`;

    expect(await consultar(sql, ['politica_de_costo_tardio'])).toBe(false);
  });

  it('arrancar_app ejecuta el punto de entrada del reparto y no las funciones internas', async () => {
    const sql = `select has_function_privilege('arrancar_app', $1, 'EXECUTE') as ok`;

    expect(await consultar(sql, ['cultivos.repartir_costo_tardio(uuid)'])).toBe(true);
    expect(await consultar(sql, ['cultivos.ajustes_a_variacion_del_recalculo(uuid, uuid)'])).toBe(true);
    expect(await consultar(sql, ['cultivos.repartir_en_divisiones(uuid, date, date, uuid, uuid, uuid)'])).toBe(false);
    expect(
      await consultar(sql, ['cultivos.repartir_recalculo_con_origen_cerrado(uuid, date, date, uuid, uuid, bigint)']),
    ).toBe(false);
    expect(await consultar(sql, ['cultivos.diferencias_de_la_division(cultivos.divisiones_de_ciclo)'])).toBe(false);
  });
});
