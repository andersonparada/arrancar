/**
 * Prueba de integración contra PostgreSQL: los recálculos de insumos solo los escriben las funciones `security definer`
 * (`diseno-cultivos.md`, CU-CT-c §4.5 y §5).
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

describe('los recálculos de insumos', () => {
  it.each(['INSERT', 'UPDATE', 'DELETE'])('arrancar_app no puede hacer %s', async (privilegio) => {
    const { rows } = await conexion.query<{ ok: boolean }>(
      `select has_table_privilege('arrancar_app', 'cultivos.recalculos_de_insumos', $1) as ok`,
      [privilegio],
    );

    expect(rows[0]!.ok).toBe(false);
  });
});

describe('funciones del recálculo de insumos', () => {
  it('arrancar_app las ejecuta y public no', async () => {
    const { rows } = await conexion.query<{ firma: string; app: boolean; publico: boolean }>(
      `select f as firma, has_function_privilege('arrancar_app', f, 'EXECUTE') as app,
              has_function_privilege('public', f, 'EXECUTE') as publico
       from unnest(array['cultivos.recalculos_por_registrar(uuid[], uuid[])',
                         'cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date)',
                         'cultivos.ajustes_de_recalculos(uuid[])',
                         'cultivos.variacion_pendiente_del_ciclo(uuid)',
                         'cultivos.devolver_recalculo_de_variacion(uuid, date)',
                         'cultivos.devolver_parte_del_origen_cerrado(uuid, uuid, date)']) as f`,
    );

    expect(rows).toHaveLength(6);
    for (const fila of rows) expect(fila, fila.firma).toMatchObject({ app: true, publico: false });
  });

  it.each([
    'diferencia_por_registrar(uuid, uuid)',
    'partes_por_division(uuid, date, bigint[])',
    'regularizar_divisiones(uuid, date, date, uuid, uuid, uuid[], bigint[])',
    'detalle_de_ajustes(uuid[])',
    'recalculos_sobre_la_cadena(uuid)',
    'parte_de_la_division(uuid, uuid)',
  ])('%s es interna', async (firma) => {
    const { rows } = await conexion.query<{ ok: boolean }>(
      `select has_function_privilege('arrancar_app', $1, 'EXECUTE') as ok`,
      [`cultivos.${firma}`],
    );

    expect(rows[0]!.ok).toBe(false);
  });
});
