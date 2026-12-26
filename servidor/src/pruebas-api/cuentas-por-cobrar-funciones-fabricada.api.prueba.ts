import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  adoptarSuContrasena,
  auditoriaDe,
  cambio,
  envejecerElAcceso,
  leerFila,
  MODULOS_DE_VENTAS,
  PERMISO_DE_FUNCIONES,
  RUTA_DE_FUNCIONES,
} from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, CONTRASENA_DE_PRUEBA, darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

const credencial = (usuario: string, contrasena: string) => ({ usuario, contrasena });

describe('la segunda persona no se puede fabricar (§24.8-K)', () => {
  const apagar = (cuenta: Awaited<ReturnType<typeof darDeAltaCuenta>>, usuario: string, contrasena: string) =>
    cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({ controlDeExistencias: false, segundaPersona: credencial(usuario, contrasena) }),
    );

  it('quien creó al usuario le puso la contraseña: no sirve de segunda persona, ni a los 31 días, hasta que la cambie él', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Ficticio',
      usuario: 'ficticiocuenta',
      modulos: MODULOS_DE_VENTAS,
    });
    const segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Ficticio',
      apellidos: 'Reciente',
      permisos: [PERMISO_DE_FUNCIONES, 'usuarios.editar'],
    });
    const nombre = (await segunda.get('/api/sesion')).cuerpo.usuario.usuario;

    const reciente = await apagar(cuenta, nombre, CONTRASENA_DE_PRUEBA);
    expect(reciente.estado).toBe(422);
    expect(reciente.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect((await leerFila(cuenta.empresaId)).control_de_existencias).toBe(true);
    const fallos = await auditoriaDe('cuentas-por-cobrar.autorizaciones', cuenta.empresaId);
    expect(fallos.filter((fila) => fila.accion === 'autorizar_fallida')).toHaveLength(1);

    await envejecerElAcceso(cuenta.cuentaId, cuenta.empresaId);
    const alos31Dias = await apagar(cuenta, nombre, CONTRASENA_DE_PRUEBA);
    expect(alos31Dias.cuerpo.error.codigo).toBe('autorizacion_invalida');

    const suya = await adoptarSuContrasena(segunda);
    expect((await apagar(cuenta, suya.usuario, suya.contrasena)).estado).toBe(200);
  });

  it('ponerle la contraseña a un colega deja rastro y lo invalida, hasta que él la cambie', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Suplanta',
      usuario: 'suplantacuenta',
      modulos: MODULOS_DE_VENTAS,
    });
    const colega = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Companero',
      apellidos: 'Antiguo',
      permisos: [PERMISO_DE_FUNCIONES, 'usuarios.editar'],
    });
    const sesion = await colega.get('/api/sesion');
    const { id, usuario } = sesion.cuerpo.usuario;
    await envejecerElAcceso(cuenta.cuentaId, cuenta.empresaId);

    const puesta = await cuenta.propietario.put(`/api/usuarios/${id}/contrasena`, {
      contrasena: 'puesta-por-otro-123',
    });
    expect(puesta.estado).toBe(204);

    const rastro = await comoPropietario<{ accion: string; usuario_id: string; anterior: any }>(
      "select accion, usuario_id, anterior from core.auditoria where recurso = 'core.usuarios' and registro_id = $1 and accion = 'cambiar_contrasena'",
      [id],
    );
    expect(rastro).toHaveLength(2);
    expect(rastro.map((fila) => fila.usuario_id)).not.toContain(id);
    expect(JSON.stringify(rastro)).not.toContain('puesta-por-otro-123');
    const rechazada = await apagar(cuenta, usuario, 'puesta-por-otro-123');
    expect(rechazada.cuerpo.error.codigo).toBe('autorizacion_invalida');

    await colega.iniciarSesion(usuario, 'puesta-por-otro-123');
    await colega.get('/api/sesion');
    // Con la que le pusieron solo puede cambiarla, por «Mi contraseña».
    const propia = await colega.put('/api/sesion/contrasena', {
      contrasena: 'la-suya-propia-456',
      contrasenaActual: 'puesta-por-otro-123',
    });
    expect(propia.estado).toBe(204);
    expect((await apagar(cuenta, usuario, 'la-suya-propia-456')).estado).toBe(200);
  });

  it('una segunda persona sin usuarios.editar cambia su propia contraseña por «Mi contraseña» y entonces sirve', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'SinEditar',
      usuario: 'sineditarcuenta',
      modulos: MODULOS_DE_VENTAS,
    });
    const segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Supervisor',
      apellidos: 'Confianza',
      permisos: [PERMISO_DE_FUNCIONES],
    });
    const { id, usuario } = (await segunda.get('/api/sesion')).cuerpo.usuario;
    const ruta = `/api/usuarios/${id}/contrasena`;
    const nueva = { contrasena: 'la-suya-sin-permisos-789', contrasenaActual: CONTRASENA_DE_PRUEBA };

    expect((await segunda.put(ruta, nueva)).estado).toBe(403);
    expect((await apagar(cuenta, usuario, CONTRASENA_DE_PRUEBA)).cuerpo.error.codigo).toBe('autorizacion_invalida');
    const equivocada = await segunda.put('/api/sesion/contrasena', { ...nueva, contrasenaActual: 'otra-cualquiera' });
    expect(equivocada.cuerpo.error.codigo).toBe('contrasena_actual_incorrecta');
    expect((await segunda.put('/api/sesion/contrasena', { contrasena: nueva.contrasena })).estado).toBe(400);

    expect((await segunda.put('/api/sesion/contrasena', nueva)).estado).toBe(204);
    await segunda.iniciarSesion(usuario, nueva.contrasena);
    await segunda.get('/api/sesion');
    await envejecerElAcceso(cuenta.cuentaId, cuenta.empresaId);
    expect((await apagar(cuenta, usuario, nueva.contrasena)).estado).toBe(200);
  });
});
