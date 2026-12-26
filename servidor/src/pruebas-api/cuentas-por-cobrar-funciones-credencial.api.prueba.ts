import { describe, expect, it } from 'vitest';
import {
  auditoriaDe,
  cambio,
  fijar,
  leerFila,
  MODULOS_DE_VENTAS,
  PERMISO_DE_FUNCIONES,
  RUTA_DE_FUNCIONES,
} from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, CONTRASENA_DE_PRUEBA, darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

const credencial = (usuario: string, contrasena: string) => ({ usuario, contrasena });

describe('la credencial de la segunda persona no se puede adivinar en silencio', () => {
  it('sin cambios no se verifica: la contraseña buena y la mala responden igual y no queda rastro', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Sin adivinar',
      usuario: 'sinadivinar',
      modulos: MODULOS_DE_VENTAS,
    });
    const segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Colega',
      apellidos: 'Sin cambios',
      permisos: [PERMISO_DE_FUNCIONES],
    });
    const nombre = (await segunda.get('/api/sesion')).cuerpo.usuario.usuario;
    await fijar(cuenta.empresaId, 'caja = false');

    const buena = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({ caja: false, segundaPersona: credencial(nombre, CONTRASENA_DE_PRUEBA) }),
    );
    const mala = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({ caja: false, segundaPersona: credencial(nombre, 'incorrecta') }),
    );

    expect(buena.estado).toBe(200);
    expect(mala.estado).toBe(200);
    expect(mala.cuerpo).toEqual(buena.cuerpo);
    expect(await auditoriaDe('cuentas-por-cobrar.autorizaciones', cuenta.empresaId)).toEqual([]);
  });

  it('cada fallo queda auditado sin la contraseña y, al quinto, ese usuario se bloquea para cualquiera', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Bloqueo',
      usuario: 'bloqueodefallos',
      modulos: MODULOS_DE_VENTAS,
    });
    const segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Victima',
      apellidos: 'De fallos',
      permisos: [PERMISO_DE_FUNCIONES],
    });
    const nombre = (await segunda.get('/api/sesion')).cuerpo.usuario.usuario;
    const apagar = (contrasena: string) =>
      cuenta.propietario.put(
        RUTA_DE_FUNCIONES,
        cambio({ controlDeExistencias: false, segundaPersona: credencial(nombre, contrasena) }),
      );

    for (let i = 0; i < 5; i++)
      expect((await apagar('adivinando-123')).cuerpo.error.codigo).toBe('autorizacion_invalida');
    const bloqueada = await apagar(CONTRASENA_DE_PRUEBA);

    expect(bloqueada.estado).toBe(429);
    expect(bloqueada.cuerpo.error.codigo).toBe('demasiados_intentos_de_autorizacion');
    expect((await leerFila(cuenta.empresaId)).control_de_existencias).toBe(true);
    const fallos = (await auditoriaDe('cuentas-por-cobrar.autorizaciones', cuenta.empresaId)).filter(
      (fila) => fila.accion === 'autorizar_fallida',
    );
    expect(fallos).toHaveLength(5);
    expect(fallos[0]!.anterior).toMatchObject({ usuarioIntentado: nombre, apaga: ['controlDeExistencias'] });
    expect(JSON.stringify(fallos)).not.toContain('adivinando-123');
  });
});

describe('la autoaprobación y los cambios de acceso recientes (§24.8-M.4)', () => {
  it('quitarle el acceso a la otra persona y apagar solo no se autoaprueba', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Ventana',
      usuario: 'ventanasincontrol',
      modulos: MODULOS_DE_VENTAS,
    });
    const segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Encargado',
      apellidos: 'Inactivado',
      permisos: [PERMISO_DE_FUNCIONES],
    });
    const { id } = (await segunda.get('/api/sesion')).cuerpo.usuario;
    expect((await cuenta.propietario.patch(`/api/usuarios/${id}`, { activo: false })).estado).toBe(204);

    const respuesta = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ controlDeExistencias: false }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autoaprobacion_bloqueada');
    expect((await leerFila(cuenta.empresaId)).control_de_existencias).toBe(true);
  });

  it('inactivar a quien nunca pudo configurar las funciones no bloquea a quien está solo (ALTA-3)', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Contador que se va',
      usuario: 'contadorquesefue',
      modulos: MODULOS_DE_VENTAS,
    });
    const contador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Contador',
      apellidos: 'Temporal',
      permisos: ['cuentas-por-cobrar.cajas.ver'],
    });
    const { id } = (await contador.get('/api/sesion')).cuerpo.usuario;
    expect((await cuenta.propietario.patch(`/api/usuarios/${id}`, { activo: false })).estado).toBe(204);

    const respuesta = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ controlDeExistencias: false }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});
