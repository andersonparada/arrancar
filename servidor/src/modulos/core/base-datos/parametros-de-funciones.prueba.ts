/**
 * Prueba contra PostgreSQL (PL-RANGO): ninguna función usa sin calificar un parámetro que se llama igual que una columna
 * de lo que lee.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { grupoConexiones } from './conexion.js';
import { migrarModulos } from './migrador.js';
import { revisarParametros } from './parametros-de-funciones.soporte.js';

/**
 * Las revisadas en las que el nombre suelto es a propósito la columna o no puede confundirse. Solo se quitan líneas: una
 * función nueva se corrige (`funcion.parametro` o `$n`), no se apunta aquí.
 */
const REVISADAS: readonly string[] = [
  // Compara `a.origen` (columna) y no el parámetro. No cambia la cifra: la restricción de `cultivos.asignaciones` deja
  // cada llave solo en la columna de su origen.
  'cultivos.asignado_vigente(text,uuid): origen',
  // `ANY(descuentos)` está fuera de la subconsulta que lee `recibos`, así que solo puede ser el parámetro.
  'planilla.descuentos_que_se_devuelven_con_el_finiquito(uuid[],boolean): descuentos',
];

let propietario: pg.Client;

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
});

afterAll(async () => {
  await propietario.end();
  await grupoConexiones.end();
});

describe('parámetros de las funciones', () => {
  it('ninguno se confunde con una columna de lo que la función lee', async () => {
    expect(await revisarParametros(propietario)).toEqual(REVISADAS);
  });

  it('detecta una función que confunde un parámetro y deja pasar la que lo califica', async () => {
    await propietario.query('begin');
    try {
      await propietario.query(`
        create schema sonda_rango;
        create table sonda_rango.periodos (desde date, hasta date);
        create function sonda_rango.mala(desde date) returns bigint language sql
          as 'select count(*) from sonda_rango.periodos p where p.hasta >= desde';
        create function sonda_rango.buena(desde date) returns bigint language sql
          as 'select count(*) from sonda_rango.periodos p where p.desde >= buena.desde and p.hasta >= $1';
        create function sonda_rango.de_bloque(hasta date) returns void language plpgsql as $$
          begin insert into sonda_rango.periodos (desde, hasta) values (de_bloque.hasta, de_bloque.hasta);
                delete from sonda_rango.periodos p where p.desde > hasta; end $$`);

      const nuevas = (await revisarParametros(propietario)).filter((linea) => linea.startsWith('sonda_rango.'));

      expect(nuevas).toEqual(['sonda_rango.de_bloque(date): hasta', 'sonda_rango.mala(date): desde']);
    } finally {
      await propietario.query('rollback');
    }
  });
});
