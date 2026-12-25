/** CXC-TOPE: quién cambia el tope del cobro directo y el de gasto, y el rastro que ve «Cobrado sin caja ni banco». */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { adoptarSuContrasena, auditoriaDe, envejecerElAcceso } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/controles';
const PERMISO = 'cuentas-por-cobrar.controles.configurar';
const REPORTE = '/api/cuentas-por-cobrar/reportes/cobrado-sin-caja-ni-banco?desde=2026-01-01&hasta=2026-01-31';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let segunda: ClienteApi;
let credencial: { usuario: string; contrasena: string };

const guardar = async (cambios: Record<string, unknown>) =>
  cuenta.propietario.put(RUTA, { ...(await actuales()), motivo: 'Lo acordó el dueño', ...cambios });
const actuales = async () => (await cuenta.propietario.get(RUTA)).cuerpo;
const topeDelReporte = async () => {
  const reporte = await cuenta.propietario.get(REPORTE);
  expect(reporte.estado).toBe(200);
  return reporte.cuerpo.topeDirecto;
};

beforeAll(async () => {
  const modulos = ['terceros', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Topes', usuario: 'propietariotopes', modulos });
});

describe('con una sola persona que configura los controles', () => {
  it('subir el tope queda autoaprobado y el reporte lo dice', async () => {
    expect(await topeDelReporte()).toEqual({ monto: '0.00', ultimoCambio: null });

    const respuesta = await guardar({ topeDeCobroDirecto: '100.00' });

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.autoaprobado).toBe(true);
    expect(await topeDelReporte()).toMatchObject({
      monto: '100.00',
      ultimoCambio: { de: '0.00', a: '100.00', motivo: 'Lo acordó el dueño', autoaprobado: true, autorizadoPor: null },
    });
  });

  it('quien cobra directo sin controles.configurar recibe 403', async () => {
    const cajero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Cobra',
      permisos: ['cuentas-por-cobrar.cobros.directo'],
    });

    const respuesta = await cajero.put(RUTA, { ...(await actuales()), topeDeCobroDirecto: '900.00', motivo: 'Yo' });

    expect(respuesta.estado).toBe(403);
    expect((await actuales()).topeDeCobroDirecto).toBe('100.00');
  });
});

describe('cuando otra persona también configura los controles', () => {
  beforeAll(async () => {
    segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Segunda',
      apellidos: 'Persona',
      permisos: [PERMISO, 'usuarios.editar'],
    });
    credencial = await adoptarSuContrasena(segunda);
    await envejecerElAcceso(cuenta.cuentaId, cuenta.empresaId);
  });

  it.each(['topeDeCobroDirecto', 'topeDeGasto'])('subir %s sin ella se rechaza y no cambia nada', async (tope) => {
    const antes = await actuales();

    const respuesta = await guardar({ [tope]: '500.00', minutosDeBloqueo: 9 });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_requerida');
    expect(await actuales()).toEqual(antes);
  });

  it('ni con la contraseña equivocada ni con la propia', async () => {
    const mal = await guardar({
      topeDeCobroDirecto: '500.00',
      segundaPersona: { ...credencial, contrasena: 'incorrecta' },
    });
    const propia = await guardar({
      topeDeCobroDirecto: '500.00',
      segundaPersona: { usuario: cuenta.usuario, contrasena: CONTRASENA_DE_PRUEBA },
    });

    expect(mal.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect(propia.cuerpo.error.codigo).toBe('autorizacion_invalida');
    const fallos = await auditoriaDe('cuentas-por-cobrar.autorizaciones', cuenta.empresaId);
    expect(fallos.filter(({ accion }) => accion === 'autorizar_fallida')).toHaveLength(2);
  });

  it('con ella pero sin motivo se rechaza y no cambia nada', async () => {
    const respuesta = await guardar({ topeDeCobroDirecto: '500.00', motivo: '', segundaPersona: credencial });

    expect(respuesta.cuerpo.error.codigo).toBe('motivo_de_configuracion_requerido');
    expect((await actuales()).topeDeCobroDirecto).toBe('100.00');
  });

  it('con ella se sube y queda quién la autorizó', async () => {
    const respuesta = await guardar({ topeDeCobroDirecto: '500.00', segundaPersona: credencial });

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.autoaprobado).toBeUndefined();
    expect(await topeDelReporte()).toMatchObject({
      monto: '500.00',
      ultimoCambio: { de: '100.00', a: '500.00', autoaprobado: false, autorizadoPor: 'Segunda Persona' },
    });
  });

  it('bajar no pide a nadie', async () => {
    const respuesta = await guardar({ topeDeCobroDirecto: '50.00' });

    expect(respuesta.estado).toBe(200);
    expect(await topeDelReporte()).toMatchObject({
      ultimoCambio: { de: '500.00', a: '50.00', autoaprobado: false, autorizadoPor: null },
    });
  });

  it('el tope de una empresa no cambia el de otra de la misma cuenta', async () => {
    const hermana = await cuenta.propietario.post('/api/empresas', { nombre: 'Hermana de topes' });
    expect(hermana.estado).toBe(201);
    await cuenta.propietario.put('/api/sesion/empresa-activa', { empresaId: hermana.cuerpo.id });

    expect((await actuales()).topeDeCobroDirecto).toBe('0.00');

    await cuenta.propietario.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    expect((await actuales()).topeDeCobroDirecto).toBe('50.00');
  });

  it('durante el bloqueo, quien se quedó solo no puede subirlo', async () => {
    const { id } = (await segunda.get('/api/sesion')).cuerpo.usuario;
    expect((await cuenta.propietario.patch(`/api/usuarios/${id}`, { activo: false })).estado).toBe(204);

    const respuesta = await guardar({ topeDeCobroDirecto: '800.00' });

    expect(respuesta.cuerpo.error.codigo).toBe('autoaprobacion_bloqueada');
    expect((await actuales()).topeDeCobroDirecto).toBe('50.00');
  });
});
