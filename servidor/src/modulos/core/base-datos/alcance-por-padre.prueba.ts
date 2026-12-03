/**
 * Aislamiento de `politicaPorPadreConAlcance` y `politicasDeDosLocalidades` sobre tablas de prueba:
 * lectura directa y escritura con un padre o una localidad ajenos, sin dejar filas.
 */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../compartido/pruebas/en-transaccion-segura.js';
import { politicaPorPadreConAlcance, politicasDeDosLocalidades } from './alcance.js';
import {
  ALCANCE,
  RECURSO,
  borrarEsquemaDePrueba,
  como,
  comoPropietario,
  dialecto,
  ids,
  nombres,
  prepararEsquemaDePrueba,
} from './alcance-datos.soporte.js';

beforeAll(prepararEsquemaDePrueba);
afterAll(borrarEsquemaDePrueba);

const contar = async (tabla: string, nombre: string) =>
  (await comoPropietario<{ n: number }>(`select count(*)::int as n from ${tabla} where nombre = '${nombre}'`)).rows[0]!
    .n;

const insertarHijo = (usuarioId: string, columnas: string, valores: string) =>
  enTransaccionSegura(como(usuarioId), (tx) =>
    tx.execute(sql.raw(`insert into prueba.hijos (empresa_id, ${columnas}) values ('${ids.e1}', ${valores})`)),
  );

const insertarTraslado = (usuarioId: string, [origen, destino]: [string, string], nombre: string) =>
  enTransaccionSegura(como(usuarioId), (tx) =>
    tx.execute(
      sql.raw(
        `insert into prueba.traslados (empresa_id, origen_id, destino_id, nombre) values ('${ids.e1}', '${origen}', '${destino}', '${nombre}')`,
      ),
    ),
  );

describe('politicaPorPadreConAlcance', () => {
  it('lee solo las hijas cuyo padre alcanza, sin pasar por el padre', async () => {
    expect(await nombres(como(ids.asignado), 'prueba.hijos')).toEqual(['hijo-uno']);
  });

  it('con alcance total sobre el padre ve todas; sin asignaciones, ninguna', async () => {
    expect(await nombres(como(ids.sinAsignar, [RECURSO]), 'prueba.hijos')).toHaveLength(3);
    expect(await nombres(como(ids.sinAsignar), 'prueba.hijos')).toEqual([]);
  });

  it('otra empresa no ve nada', async () => {
    expect(await nombres(como(ids.asignado, [], ids.e2), 'prueba.hijos')).toEqual([]);
  });

  it('no inserta con un padre ajeno y no deja la fila', async () => {
    const intento = insertarHijo(ids.asignado, 'registro_id, nombre', `'${ids.r2}', 'intruso'`);
    await expect(intento).rejects.toThrow();
    expect(await contar('prueba.hijos', 'intruso')).toBe(0);
  });

  it('una columna opcional admite nulo pero no un padre ajeno', async () => {
    await insertarHijo(ids.asignado, 'registro_id, nombre', `'${ids.r1}', 'propio'`);
    expect(await contar('prueba.hijos', 'propio')).toBe(1);
    const cruzado = insertarHijo(ids.asignado, 'registro_id, otro_id, nombre', `'${ids.r1}', '${ids.r2}', 'cruzado'`);
    await expect(cruzado).rejects.toThrow();
    expect(await contar('prueba.hijos', 'cruzado')).toBe(0);
  });

  it('no cambia ni borra hijas de un padre ajeno', async () => {
    const [cambiadas, borradas] = await enTransaccionSegura(como(ids.asignado), async (tx) => [
      (await tx.execute(sql`update prueba.hijos set nombre = 'X' where nombre = 'hijo-dos' returning id`)).rows.length,
      (await tx.execute(sql`delete from prueba.hijos where nombre = 'hijo-dos' returning id`)).rows.length,
    ]);
    expect([cambiadas, borradas]).toEqual([0, 0]);
  });

  it('genera una política restrictiva por columna y valida los nombres', () => {
    const politica = politicaPorPadreConAlcance({
      padre: 'ganaderia.animales',
      hija: 'pesajes',
      columna: 'animal_id',
      opcional: true,
    });
    expect(politica.name).toBe('padre_animal_id');
    const texto = dialecto.sqlToQuery(politica.using as ReturnType<typeof sql.raw>).sql;
    expect(texto).toContain(
      'pesajes.animal_id is null or exists (select 1 from ganaderia.animales p where p.id = pesajes.animal_id',
    );
    expect(() => politicaPorPadreConAlcance({ padre: "x'; drop table y; --", hija: 'h', columna: 'a' })).toThrow();
    expect(() => politicaPorPadreConAlcance({ padre: 'animales', hija: 'h', columna: 'a b' })).toThrow();
  });
});

describe('politicasDeDosLocalidades', () => {
  it('ve el traslado quien alcanza el origen o el destino', async () => {
    expect(await nombres(como(ids.asignado), 'prueba.traslados')).toEqual(['de-uno-a-dos', 'interno-uno']);
    expect(await nombres(como(ids.otroAsignado), 'prueba.traslados')).toEqual(['de-uno-a-dos']);
    expect(await nombres(como(ids.sinAsignar), 'prueba.traslados')).toEqual([]);
  });

  it('con solo el origen no crea un traslado hacia una finca ajena', async () => {
    await expect(insertarTraslado(ids.asignado, [ids.r1, ids.r2], 'ajeno')).rejects.toThrow();
    expect(await contar('prueba.traslados', 'ajeno')).toBe(0);
  });

  it('con las dos localidades sí crea', async () => {
    await insertarTraslado(ids.asignado, [ids.r1, ids.r1], 'propio');
    expect(await contar('prueba.traslados', 'propio')).toBe(1);
  });

  it('no anula ni cambia un traslado al que le falta una de las dos', async () => {
    for (const quien of [ids.asignado, ids.otroAsignado]) {
      const [cambiados, borrados] = await enTransaccionSegura(como(quien), async (tx) => [
        (await tx.execute(sql`update prueba.traslados set nombre = 'X' where nombre = 'de-uno-a-dos' returning id`))
          .rows.length,
        (await tx.execute(sql`delete from prueba.traslados where nombre = 'de-uno-a-dos' returning id`)).rows.length,
      ]);
      expect([cambiados, borrados]).toEqual([0, 0]);
    }
    expect(await contar('prueba.traslados', 'de-uno-a-dos')).toBe(1);
  });

  it('con alcance total sobre las localidades borra', async () => {
    const borrados = await enTransaccionSegura(
      como(ids.sinAsignar, [RECURSO]),
      async (tx) =>
        (await tx.execute(sql`delete from prueba.traslados where nombre = 'de-uno-a-dos' returning id`)).rows.length,
    );
    expect(borrados).toBe(1);
  });

  it('genera cuatro políticas restrictivas y valida los nombres', () => {
    const politicas = politicasDeDosLocalidades(ALCANCE, 'origen_id', 'destino_id');
    expect(politicas.map((p) => p.for)).toEqual(['select', 'insert', 'update', 'delete']);
    expect(politicas.every((p) => p.as === 'restrictive')).toBe(true);
    expect(() => politicasDeDosLocalidades(ALCANCE, "o'; --", 'd')).toThrow();
  });
});
