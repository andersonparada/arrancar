import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  auditoriaDe,
  cambio,
  DE_FABRICA,
  leerFila,
  reiniciar,
  MODULOS_DE_VENTAS,
  RUTA_DE_FUNCIONES,
} from './soporte/cuentas-por-cobrar-funciones.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Funciones de ventas',
    usuario: 'funcionesventas',
    modulos: MODULOS_DE_VENTAS,
  });
  otra = await darDeAltaCuenta(entorno, {
    nombre: 'Otras funciones',
    usuario: 'otrasfunciones',
    modulos: MODULOS_DE_VENTAS,
  });
});

describe('ver y cambiar las funciones de la empresa', () => {
  it('la empresa nace con lo acordado: caja apagada y lo demás encendido', async () => {
    const respuesta = await cuenta.propietario.get(RUTA_DE_FUNCIONES);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toEqual(DE_FABRICA);
  });

  it('encender la caja se guarda, queda en la auditoría con el antes y el después y exige motivo', async () => {
    const sinMotivo = await cuenta.propietario.put(RUTA_DE_FUNCIONES, { ...DE_FABRICA, caja: true });
    const guardado = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({ caja: true, motivo: 'Abrimos el mostrador' }),
    );

    expect(sinMotivo.estado).toBe(400);
    expect(guardado.estado).toBe(200);
    expect(guardado.cuerpo).toEqual({ ...DE_FABRICA, caja: true });
    expect((await leerFila(cuenta.empresaId)).caja).toBe(true);
    const [entrada] = await auditoriaDe('cuentas-por-cobrar.funciones', cuenta.empresaId);
    expect(entrada).toMatchObject({
      accion: 'configurar',
      registro_id: cuenta.empresaId,
      motivo: 'Abrimos el mostrador',
    });
    expect(entrada!.anterior).toMatchObject({
      antes: DE_FABRICA,
      despues: { ...DE_FABRICA, caja: true },
      enciende: ['caja'],
    });
    await reiniciar(cuenta.empresaId);
  });

  it('sin el permiso ni se ven ni se cambian', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Funciones',
      permisos: ['cuentas-por-cobrar.ventas.ver'],
    });

    expect((await lector.get(RUTA_DE_FUNCIONES)).estado).toBe(403);
    expect((await lector.put(RUTA_DE_FUNCIONES, cambio())).estado).toBe(403);
  });

  it('el crédito sin cartera se rechaza con su código y no cambia nada', async () => {
    const respuesta = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ cartera: false }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('credito_sin_cartera');
    expect(await leerFila(cuenta.empresaId)).toMatchObject({ credito: true, cartera: true });
  });
});

describe('la sesión lleva las funciones de la empresa activa y no las de otra', () => {
  it('cada cuenta ve las suyas', async () => {
    await otra.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: true }));

    const mia = (await cuenta.propietario.get('/api/sesion')).cuerpo.configuracion;
    const ajena = (await otra.propietario.get('/api/sesion')).cuerpo.configuracion;

    expect(mia['cuentas-por-cobrar.funciones.caja']).toBe(false);
    expect(mia['cuentas-por-cobrar.funciones.cartera']).toBe(true);
    expect(ajena['cuentas-por-cobrar.funciones.caja']).toBe(true);
  });

  it('sin el módulo activo la sesión no trae nada de funciones', async () => {
    const sinModulo = await darDeAltaCuenta(entorno, {
      nombre: 'Sin ventas',
      usuario: 'sinventasfun',
      modulos: ['terceros'],
    });

    const configuracion = (await sinModulo.propietario.get('/api/sesion')).cuerpo.configuracion;

    expect(Object.keys(configuracion).filter((clave) => clave.startsWith('cuentas-por-cobrar.funciones'))).toEqual([]);
  });
});
