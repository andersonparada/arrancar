/** CXC-DG §8: el dueño de cada empresa lo nombra solo soporte, y su contraseña solo la restablece soporte. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Patente de comercio 123, pedido por correo.';
let cuenta: CuentaDePrueba;
let administrador: ClienteApi;
let duenoId: string;

const idDe = async (usuario: string): Promise<string> =>
  (await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [usuario]))[0]!.id;
const ruta = () => `/api/plataforma/cuentas/${cuenta.cuentaId}/empresas/${cuenta.empresaId}/duenos`;
const reiniciar = (quien: ClienteApi, cuerpo: object) =>
  quien.put(`/api/usuarios/${duenoId}/contrasena`, { contrasena: 'otra-contrasena-larga', ...cuerpo });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Duenos', usuario: 'duena' });
  // El dueño estrena la suya y termina el alta: lo que la empresa crea después conserva su contraseña (SOP-1c).
  await estrenarLaDelPropietario();
  administrador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Admin',
    apellidos: 'Usuarios',
    permisos: ['usuarios.ver', 'usuarios.editar'],
  });
  duenoId = await idDe('duena');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
});

async function estrenarLaDelPropietario(): Promise<void> {
  const cambio = await cuenta.propietario.put('/api/sesion/contrasena', {
    contrasena: CONTRASENA_DE_PRUEBA,
    contrasenaActual: CONTRASENA_DE_PRUEBA,
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  await cuenta.propietario.iniciarSesion('duena', CONTRASENA_DE_PRUEBA);
  await cuenta.propietario.get('/api/sesion');
}

describe('dueños de la empresa', () => {
  it('el alta exige contestar y, si es el dueño, con qué se comprobó, y lo nombra en la primera empresa', async () => {
    const alta = {
      nombreCuenta: 'Con dueño',
      empresa: { nombre: 'Finca Con Dueño' },
      propietario: { nombres: 'Marta', apellidos: 'Dueña', contrasena: CONTRASENA_DE_PRUEBA },
    };
    const sinRespuesta = await entorno.soporte.post('/api/plataforma/cuentas', alta);
    const sinMotivo = await entorno.soporte.post('/api/plataforma/cuentas', { ...alta, propietarioEsElDueno: true });
    const creada = await entorno.soporte.post('/api/plataforma/cuentas', {
      ...alta,
      propietarioEsElDueno: true,
      motivoDeDueno: MOTIVO,
    });

    expect([sinRespuesta.estado, sinMotivo.estado, creada.estado]).toEqual([400, 400, 201]);
    const { cuenta: nueva, empresa } = creada.cuerpo;
    const vista = await entorno.soporte.get(`/api/plataforma/cuentas/${nueva.id}/empresas/${empresa.id}/duenos`);
    expect(vista.cuerpo.duenos).toEqual([expect.objectContaining({ usuario: 'mduena', motivo: MOTIVO })]);
    const rastro = await comoPropietario('select 1 from core.auditoria where recurso = $1 and empresa_id = $2', [
      'core.duenos-de-empresas',
      empresa.id,
    ]);
    expect(rastro).toHaveLength(1);
  });

  it('solo soporte nombra: un administrador no puede, ni por la base', async () => {
    const intento = await cuenta.propietario.post(ruta(), { usuarioId: duenoId, motivo: MOTIVO });
    const porLaBase = await rechazoDe(
      { usuarioId: duenoId, cuentaId: cuenta.cuentaId },
      'insert into core.duenos_de_empresas (empresa_id, usuario_id, motivo, designado_por) values ($1, $2, $3, $2)',
      { parametros: [cuenta.empresaId, duenoId, MOTIVO] },
    );

    expect(intento.estado).toBe(403);
    expect(porLaBase?.codigo).toBe('42501');
  });

  it('soporte nombra a quien trabaja en la empresa, una sola vez, y nunca a soporte', async () => {
    const soporteId = (
      await comoPropietario<{ id: string }>('select id from core.usuarios where es_superacceso', [])
    )[0]!.id;
    const aSoporte = await entorno.soporte.post(ruta(), { usuarioId: soporteId, motivo: MOTIVO });
    const nombrado = await entorno.soporte.post(ruta(), { usuarioId: duenoId, motivo: MOTIVO });
    const repetido = await entorno.soporte.post(ruta(), { usuarioId: duenoId, motivo: MOTIVO });

    expect(aSoporte.cuerpo.error.codigo).toBe('usuario_no_puede_ser_dueno');
    expect(nombrado.estado).toBe(201);
    expect(repetido.cuerpo.error.codigo).toBe('ya_es_dueno');
    const enLaEmpresa = await cuenta.propietario.get('/api/duenos-de-la-empresa');
    expect(enLaEmpresa.cuerpo).toEqual([expect.objectContaining({ usuario: 'duena' })]);
  });

  it('su contraseña no la restablece un administrador; soporte sí, diciendo por qué; él la cambia', async () => {
    const delAdministrador = await reiniciar(administrador, {});
    const sinMotivo = await reiniciar(entorno.soporte, {});
    const conMotivo = await reiniciar(entorno.soporte, { motivo: 'La olvidó y llamó por teléfono.' });

    expect(delAdministrador.cuerpo.error.codigo).toBe('contrasena_de_dueno_solo_soporte');
    expect(sinMotivo.cuerpo.error.codigo).toBe('falta_el_motivo_del_restablecimiento');
    expect(conMotivo.estado).toBe(204);
    await cuenta.propietario.iniciarSesion('duena', 'otra-contrasena-larga');
    await cuenta.propietario.get('/api/sesion');
    const suya = await cuenta.propietario.put('/api/sesion/contrasena', {
      contrasena: CONTRASENA_DE_PRUEBA,
      contrasenaActual: 'otra-contrasena-larga',
    });
    expect(suya.estado).toBe(204);
    await cuenta.propietario.iniciarSesion('duena', CONTRASENA_DE_PRUEBA);
    await cuenta.propietario.get('/api/sesion');
  });

  it('el retiro queda escrito, no se repite y nadie lo borra', async () => {
    const [{ id }] = (await entorno.soporte.get(ruta())).cuerpo.duenos;
    const retirar = () => entorno.soporte.post(`${ruta()}/${id}/retiro`, { motivo: 'Vendió la finca.' });
    const primero = await retirar();
    const segundo = await retirar();
    const reponer = await rechazoDe(
      {},
      'update core.duenos_de_empresas set retirado_por = null, retirado_en = null, motivo_de_retiro = null where id = $1',
      { parametros: [id], comoDueno: true },
    );

    expect([primero.estado, segundo.estado]).toEqual([204, 404]);
    expect(reponer?.codigo).toBe('23514');
    expect((await cuenta.propietario.get('/api/duenos-de-la-empresa')).cuerpo).toEqual([]);
    expect((await reiniciar(administrador, {})).estado).toBe(204);
  });
});
