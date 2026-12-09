/**
 * Prueba de integración contra PostgreSQL: toda llave foránea de `cultivos` hacia una tabla que tiene `empresa_id`
 * lo incluye (`diseno-cultivos.md` §5, S-13 a). La llave foránea sola no respeta la seguridad por filas: sin la
 * empresa en la llave, se podría apuntar a un registro de otra empresa.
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

describe('llaves foráneas de Cultivos', () => {
  it('todas las que apuntan a una tabla por empresa incluyen empresa_id', async () => {
    const { rows } = await conexion.query<{ llave: string }>(
      `select f.conname as llave
       from pg_constraint f
       join pg_class c_origen on c_origen.oid = f.conrelid
       join pg_namespace n_origen on n_origen.oid = c_origen.relnamespace
       where f.contype = 'f' and n_origen.nspname = 'cultivos'
         and exists (select 1 from pg_attribute a
                     where a.attrelid = f.confrelid and a.attname = 'empresa_id' and not a.attisdropped)
         and not exists (select 1 from pg_attribute o
                         where o.attrelid = f.conrelid and o.attnum = any(f.conkey) and o.attname = 'empresa_id')`,
    );

    expect(rows.map((fila) => fila.llave)).toEqual([]);
  });

  it('hay llaves compuestas hacia Inventarios y hacia los catálogos de Cultivos', async () => {
    const { rows } = await conexion.query<{ llave: string }>(
      `select f.conname as llave from pg_constraint f
       join pg_class c on c.oid = f.conrelid join pg_namespace n on n.oid = c.relnamespace
       where f.contype = 'f' and n.nspname = 'cultivos' and array_length(f.conkey, 1) = 2`,
    );

    expect(rows.map((fila) => fila.llave)).toEqual(
      expect.arrayContaining([
        'productos_de_cultivo_articulo_fk',
        'productos_de_cultivo_destino_fk',
        'tipos_de_labor_rubro_fk',
        'datos_de_insumos_articulo_fk',
        'variedades_cultivo_fk',
      ]),
    );
  });
});
