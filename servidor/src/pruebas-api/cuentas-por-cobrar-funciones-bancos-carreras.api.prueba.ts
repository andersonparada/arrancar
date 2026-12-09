import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cambio, leerFila, MODULOS_DE_VENTAS, RUTA_DE_FUNCIONES } from './soporte/cuentas-por-cobrar-funciones.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const modulo = (cuenta: CuentaDePrueba, clave: string) => `/api/plataforma/cuentas/${cuenta.cuentaId}/modulos/${clave}`;

describe('la regla «caja sin Bancos» no se salta', () => {
  let saltada: CuentaDePrueba;
  let carrera: CuentaDePrueba;

  beforeAll(async () => {
    saltada = await darDeAltaCuenta(entorno, {
      nombre: 'Salto de regla',
      usuario: 'saltoderegla',
      modulos: MODULOS_DE_VENTAS,
    });
    carrera = await darDeAltaCuenta(entorno, {
      nombre: 'Carrera de caja',
      usuario: 'carreradecaja',
      modulos: MODULOS_DE_VENTAS,
    });
  });

  it('apagar Ventas y cobros no libera a Bancos mientras la caja siga encendida', async () => {
    await saltada.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));
    await entorno.soporte.delete(modulo(saltada, 'cuentas-por-cobrar'));

    const rechazado = await entorno.soporte.delete(modulo(saltada, 'bancos'));

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('modulo_en_uso');
    await entorno.soporte.put(modulo(saltada, 'cuentas-por-cobrar'));
    expect(await leerFila(saltada.empresaId)).toMatchObject({ caja: true });
  });

  it('encender la caja espera a quien desactiva Bancos y se rechaza si este termina primero', async () => {
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query('select pg_advisory_xact_lock(hashtextextended($1::text, 0))', [
        `core.modulos:${carrera.cuentaId}`,
      ]);
      await conexion.query("delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'", [
        carrera.cuentaId,
      ]);

      const encendido = carrera.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));
      const antes = await Promise.race([encendido, new Promise((r) => setTimeout(() => r('espera'), 500))]);
      await conexion.query('commit');
      const respuesta = await encendido;

      expect(antes).toBe('espera');
      expect(respuesta.estado).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('caja_sin_bancos');
      expect(await leerFila(carrera.empresaId)).toMatchObject({ caja: false });
    } finally {
      await conexion.end();
    }
  });
});
