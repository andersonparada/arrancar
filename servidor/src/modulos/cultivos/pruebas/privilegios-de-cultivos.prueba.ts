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
  it.each([
    ['costos_del_ciclo', 'monto'],
    ['trabajadores_de_labor', 'monto'],
    ['renglones_de_aplicacion', 'costo'],
    ['deterioro_por_salida', 'monto'],
    ['lineas_de_reparto', 'monto'],
    ['renglones_de_division', 'monto'],
    ['rebajas_de_presupuesto', 'monto_rebajado'],
    ['ajustes_de_renta_al_cerrar', 'monto'],
  ])('%s solo admite insert', async (tabla, columnaDeDinero) => {
    expect(await tiene(tabla, 'INSERT')).toBe(true);
    for (const privilegio of ['UPDATE', 'DELETE'] as const) expect(await tiene(tabla, privilegio)).toBe(false);
    expect(await puedeActualizarColumna(tabla, columnaDeDinero)).toBe(false);
  });
});

describe('los recálculos de insumos', () => {
  it('solo los escriben las funciones de la base', async () => {
    for (const privilegio of ['INSERT', 'UPDATE', 'DELETE'] as const)
      expect(await tiene('recalculos_de_insumos', privilegio)).toBe(false);
  });
});

describe('tablas que no se borran y solo cambian en lo permitido', () => {
  it.each([
    'labores',
    'aplicaciones',
    'cosechas',
    'perdidas',
    'asignaciones',
    'repartos',
    'divisiones_de_ciclo',
    'cargos_por_depreciacion',
    'ciclos',
    'plantaciones',
  ])('%s no admite delete', async (tabla) => {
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

  it('una aplicación solo cambia en las columnas de la anulación: su costo lo cambia solo la función del recálculo', async () => {
    expect(await puedeActualizarColumna('aplicaciones', 'estado')).toBe(true);
    expect(await puedeActualizarColumna('aplicaciones', 'motivo_de_anulacion')).toBe(true);
    for (const columna of [
      'costo_total',
      'documento_de_inventario_id',
      'bodega_id',
      'ciclo_id',
      'fecha',
      'carencia_hasta',
    ]) {
      expect(await puedeActualizarColumna('aplicaciones', columna), columna).toBe(false);
    }
  });

  it('una asignación solo cambia en las columnas de la anulación', async () => {
    expect(await puedeActualizarColumna('asignaciones', 'estado')).toBe(true);
    expect(await puedeActualizarColumna('asignaciones', 'motivo_de_anulacion')).toBe(true);
    for (const columna of ['monto', 'ciclo_id', 'fecha', 'linea_de_documento_id', 'movimiento_bancario_id']) {
      expect(await puedeActualizarColumna('asignaciones', columna), columna).toBe(false);
    }
  });

  it('un reparto solo cambia en las columnas de la anulación', async () => {
    expect(await puedeActualizarColumna('repartos', 'estado')).toBe(true);
    expect(await puedeActualizarColumna('repartos', 'motivo_de_anulacion')).toBe(true);
    for (const columna of ['monto', 'monto_no_absorbido', 'mes', 'fecha', 'localidad_id', 'de_cierre']) {
      expect(await puedeActualizarColumna('repartos', columna), columna).toBe(false);
    }
  });

  it('un cargo por depreciación solo cambia en las columnas de la anulación', async () => {
    expect(await puedeActualizarColumna('cargos_por_depreciacion', 'estado')).toBe(true);
    expect(await puedeActualizarColumna('cargos_por_depreciacion', 'motivo_de_anulacion')).toBe(true);
    for (const columna of ['monto', 'mes', 'fecha', 'activo_fijo_id', 'ciclo_id', 'localidad_id', 'forma']) {
      expect(await puedeActualizarColumna('cargos_por_depreciacion', columna), columna).toBe(false);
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

const TABLAS_LIBRES = [
  'cultivos',
  'variedades',
  'productos_de_cultivo',
  'destinos',
  'datos_de_insumos',
  'siembras_de_catalogos',
  'rubros',
  'tipos_de_labor',
  'jornaleros',
  'renglones_de_presupuesto',
  'producciones_esperadas',
  'parcelas_de_ciclos',
  'parcelas_de_plantaciones',
];
const TABLAS_RESTRINGIDAS = [
  'costos_del_ciclo',
  'trabajadores_de_labor',
  'labores',
  'aplicaciones',
  'asignaciones',
  'repartos',
  'lineas_de_reparto',
  'divisiones_de_ciclo',
  'renglones_de_division',
  'ajustes_de_division',
  'renglones_de_ajuste_de_division',
  'rebajas_de_presupuesto',
  'cargos_por_depreciacion',
  'renglones_de_aplicacion',
  'recalculos_de_insumos',
  'cosechas',
  'renglones_de_cosecha',
  'perdidas',
  'perdidas_de_parcelas',
  'cierres_de_ciclo',
  'ajustes_de_renta_al_cerrar',
  'deterioro_por_salida',
  'ciclos',
  'plantaciones',
];

describe('catálogos y tablas sin restricción', () => {
  it.each(TABLAS_LIBRES)('%s admite insert, update y delete', async (tabla) => {
    for (const privilegio of ['INSERT', 'UPDATE', 'DELETE'] as const)
      expect(await tiene(tabla, privilegio), `${tabla} ${privilegio}`).toBe(true);
  });
});

describe('funciones de la base', () => {
  it('arrancar_app puede borrar ciclos y plantaciones solo por las funciones con comprobaciones', async () => {
    const { rows } = await conexion.query<{ funcion: string; ok: boolean }>(
      `select f as funcion, has_function_privilege('arrancar_app', 'cultivos.' || f || '(uuid)', 'EXECUTE') as ok
       from unnest(array['eliminar_ciclo', 'eliminar_plantacion', 'tipo_de_labor_en_uso', 'jornalero_en_uso',
                         'rubro_en_uso', 've_la_localidad', 'ciclo_con_movimientos',
                         'asignaciones_vigentes_de_linea', 'asignaciones_vigentes_de_movimiento',
                         'asignaciones_vigentes_de_documento']) as f`,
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
      asignaciones_vigentes_de_linea: true,
      asignaciones_vigentes_de_movimiento: true,
      asignaciones_vigentes_de_documento: true,
    });
  });
});

describe('funciones del recálculo de insumos', () => {
  it('arrancar_app las ejecuta y public no', async () => {
    const { rows } = await conexion.query<{ firma: string; app: boolean; publico: boolean }>(
      `select f as firma, has_function_privilege('arrancar_app', f, 'EXECUTE') as app,
              has_function_privilege('public', f, 'EXECUTE') as publico
       from unnest(array['cultivos.aplicaciones_de_movimientos(uuid[])',
                         'cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date, numeric)']) as f`,
    );

    expect(rows).toHaveLength(2);
    for (const fila of rows) expect(fila, fila.firma).toMatchObject({ app: true, publico: false });
  });
});

describe('lo que Cultivos necesita de otros esquemas', () => {
  it('arrancar_app puede bloquear con for share el documento y el movimiento que asigna (pide update)', async () => {
    const { rows } = await conexion.query<{ tabla: string; ok: boolean }>(
      `select t as tabla, has_table_privilege('arrancar_app', t, 'UPDATE') as ok
       from unnest(array['libro_de_compras.documentos', 'bancos.movimientos']) as t`,
    );

    expect(rows).toEqual([
      { tabla: 'libro_de_compras.documentos', ok: true },
      { tabla: 'bancos.movimientos', ok: true },
    ]);
  });
});

describe('llaves hacia ciclos y plantaciones', () => {
  it('todas las que salen de tablas con costo son «no action»: borrar un ciclo con historia falla', async () => {
    const { rows } = await conexion.query<{ llave: string; borrado: string }>(
      `select f.conname as llave, f.confdeltype as borrado
       from pg_constraint f
       join pg_class o on o.oid = f.conrelid
       join pg_class d on d.oid = f.confrelid
       join pg_namespace n on n.oid = o.relnamespace
       where f.contype = 'f' and n.nspname = 'cultivos' and d.relname in ('ciclos', 'plantaciones')
         and o.relname in ('labores', 'aplicaciones', 'asignaciones', 'costos_del_ciclo', 'trabajadores_de_labor', 'parcelas_de_ciclos',
                           'renglones_de_presupuesto')`,
    );

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((fila) => fila.borrado !== 'a').map((fila) => fila.llave)).toEqual([]);
  });
});

describe('todas las tablas del esquema', () => {
  it('quedan clasificadas con lo que esta prueba conoce, sin que sobre ni falte una', async () => {
    const { rows } = await conexion.query<{ tabla: string }>(
      `select tablename as tabla from pg_tables where schemaname = 'cultivos' order by 1`,
    );

    expect(rows.map((fila) => fila.tabla)).toEqual([...TABLAS_LIBRES, ...TABLAS_RESTRINGIDAS].sort());
  });
});

describe('funciones de uso de ciclos y rubros (CU-3, CU-4 y CU-5)', () => {
  it.each(['ciclo_con_movimientos', 'rubro_en_uso'])(
    '%s sigue mirando las aplicaciones y las asignaciones a la vez',
    async (funcion) => {
      const { rows } = await conexion.query<{ definicion: string }>(
        `select pg_get_functiondef(p.oid) as definicion from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cultivos' and p.proname = $1`,
        [funcion],
      );

      expect(rows).toHaveLength(1);
      for (const tabla of ['aplicaciones', 'asignaciones', 'labores'])
        expect(rows[0]!.definicion).toContain(`cultivos.${tabla}`);
    },
  );
});
