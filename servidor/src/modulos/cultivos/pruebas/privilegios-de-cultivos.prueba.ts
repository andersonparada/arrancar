/**
 * Prueba de integración contra PostgreSQL: lo que `arrancar_app` nunca debe hacer en las tablas de Cultivos
 * (`diseno-cultivos.md` §5.18). Cada paso que suma tablas suma aquí las suyas.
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

type Privilegio = 'INSERT' | 'UPDATE' | 'DELETE';

async function tiene(tabla: string, privilegio: Privilegio): Promise<boolean> {
  const { rows } = await conexion.query<{ ok: boolean }>(`select has_table_privilege('arrancar_app', $1, $2) as ok`, [
    `cultivos.${tabla}`,
    privilegio,
  ]);
  return rows[0]!.ok;
}

async function puedeActualizarColumna(tabla: string, columna: string): Promise<boolean> {
  const { rows } = await conexion.query<{ ok: boolean }>(
    `select has_column_privilege('arrancar_app', $1, $2, 'UPDATE') as ok`,
    [`cultivos.${tabla}`, columna],
  );
  return rows[0]!.ok;
}

describe('tablas que solo se agregan (sin update ni delete)', () => {
  it.each(['costos_del_ciclo', 'trabajadores_de_labor'])('%s solo admite insert', async (tabla) => {
    expect(await tiene(tabla, 'INSERT')).toBe(true);
    expect(await tiene(tabla, 'UPDATE')).toBe(false);
    expect(await tiene(tabla, 'DELETE')).toBe(false);
    expect(await puedeActualizarColumna(tabla, 'monto')).toBe(false);
  });
});

describe('tablas que no se borran y solo cambian en lo permitido', () => {
  it.each(['labores', 'ciclos', 'plantaciones'])('%s no admite delete', async (tabla) => {
    expect(await tiene(tabla, 'INSERT')).toBe(true);
    expect(await tiene(tabla, 'DELETE')).toBe(false);
    expect(await tiene(tabla, 'UPDATE')).toBe(false);
  });

  it('una labor solo cambia en las columnas de la anulación', async () => {
    expect(await puedeActualizarColumna('labores', 'estado')).toBe(true);
    expect(await puedeActualizarColumna('labores', 'motivo_de_anulacion')).toBe(true);
    for (const columna of ['tarifa', 'costo_de_jornales', 'carga_laboral', 'jornales', 'ciclo_id', 'fecha']) {
      expect(await puedeActualizarColumna('labores', columna), columna).toBe(false);
    }
  });

  it('un ciclo nunca cambia su clase, su localidad, su cultivo ni su código', async () => {
    expect(await puedeActualizarColumna('ciclos', 'estado')).toBe(true);
    for (const columna of ['clase', 'localidad_id', 'cultivo_id', 'codigo']) {
      expect(await puedeActualizarColumna('ciclos', columna), columna).toBe(false);
    }
  });

  it('una plantación nunca cambia su clase, su localidad, su cultivo ni su código', async () => {
    expect(await puedeActualizarColumna('plantaciones', 'estado')).toBe(true);
    for (const columna of ['localidad_id', 'cultivo_id', 'codigo']) {
      expect(await puedeActualizarColumna('plantaciones', columna), columna).toBe(false);
    }
  });
});

describe('catálogos y tablas sin restricción', () => {
  it.each(['rubros', 'tipos_de_labor', 'jornaleros', 'renglones_de_presupuesto', 'parcelas_de_ciclos'])(
    '%s admite insert, update y delete',
    async (tabla) => {
      for (const privilegio of ['INSERT', 'UPDATE', 'DELETE'] as const)
        expect(await tiene(tabla, privilegio), `${tabla} ${privilegio}`).toBe(true);
    },
  );
});

describe('funciones de la base', () => {
  it('arrancar_app puede borrar ciclos y plantaciones solo por las funciones con comprobaciones', async () => {
    const { rows } = await conexion.query<{ funcion: string; ok: boolean }>(
      `select f as funcion, has_function_privilege('arrancar_app', 'cultivos.' || f || '(uuid)', 'EXECUTE') as ok
       from unnest(array['eliminar_ciclo', 'eliminar_plantacion', 'tipo_de_labor_en_uso', 'jornalero_en_uso',
                         'rubro_en_uso', 've_la_localidad', 'ciclo_con_movimientos']) as f`,
    );

    const permisos = Object.fromEntries(rows.map((fila) => [fila.funcion, fila.ok]));

    expect(permisos).toEqual({
      eliminar_ciclo: true,
      eliminar_plantacion: true,
      tipo_de_labor_en_uso: true,
      jornalero_en_uso: true,
      rubro_en_uso: true,
      ve_la_localidad: false,
      ciclo_con_movimientos: false,
    });
  });
});

describe('todas las tablas del esquema', () => {
  it('quedan clasificadas con lo que esta prueba conoce', async () => {
    const { rows } = await conexion.query<{ tabla: string }>(
      `select tablename as tabla from pg_tables where schemaname = 'cultivos' order by tablename`,
    );

    expect(rows.map((fila) => fila.tabla)).toEqual(
      expect.arrayContaining(['labores', 'trabajadores_de_labor', 'costos_del_ciclo', 'ciclos', 'plantaciones']),
    );
  });
});
