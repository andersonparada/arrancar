import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { prepararBaseDeDatos } from '../pruebas-api/soporte/base-datos-de-prueba.js';
import { BasesDeDemo, cuentasEnLaBase } from './bases.js';
import { BASE_DE_DEMO, conBase } from './entorno.js';

/** La base del worker; la consulta se prueba aquí porque las órdenes solo la corren sobre las de la demo. */
const url = process.env.DATABASE_URL_PROPIETARIO!;

describe('B4: la lectura de las cuentas de una base', () => {
  it('devuelve las que hay', async () => {
    await prepararBaseDeDatos();
    const nombre = `Cuenta ajena ${randomUUID()}`;
    const conexion = new pg.Client({ connectionString: url });
    await conexion.connect();
    await conexion.query('insert into core.cuentas (nombre) values ($1)', [nombre]);
    await conexion.end();
    await expect(cuentasEnLaBase(url)).resolves.toEqual([nombre]);
  });

  it('una base sin tablas no tiene cuentas', async () => {
    await expect(cuentasEnLaBase(conBase(url, 'postgres'))).resolves.toEqual([]);
  });

  it('las bases de la demo la usan si no se les da otra: sin servidor, fallan en vez de darse por vacías', async () => {
    class Existentes extends BasesDeDemo {
      override existe = async () => true;
    }
    const sinServidor = 'postgres://arrancar:x@127.0.0.1:9/arrancar';
    const bases = new Existentes({ urlDeAplicacion: sinServidor, urlDePropietario: sinServidor, contrasena: '' });
    await expect(bases.exigirSoloDeDemo([], [BASE_DE_DEMO])).rejects.toThrow(/ECONNREFUSED/);
  });
});
