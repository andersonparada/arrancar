/** SOP-1c: lo que pasa al terminar el alta, y el propietario con más de una cuenta. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  NUEVA,
  TEMPORAL,
  crearPorSoporte,
  darDeAlta,
  entrar,
  esperarError,
  estrenar,
  pedirAlta,
  ponerPorSoporte,
  terminadaEn,
  type Alta,
} from './soporte/fin-del-alta.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();

describe('durante el alta soporte reparte roles, pero no se escapa del final', () => {
  let alta: Alta;
  let rolId: string;

  beforeAll(async () => {
    alta = await darDeAlta(entorno, 'Escurridiza', 'duenaescurridiza');
    const soporte = await soporteEn(entorno, alta.empresaId);
    const rol = await soporte.post('/api/roles', { nombre: 'Casi todo', permisos: ['usuarios.ver'] });
    expect(rol.estado, JSON.stringify(rol.cuerpo)).toBe(201);
    rolId = rol.cuerpo.id;
  });

  it('no le quita el acceso total al propietario', async () => {
    const soporte = await soporteEn(entorno, alta.empresaId);
    const ruta = `/api/usuarios/${alta.propietarioId}/permisos`;

    esperarError(await soporte.put(ruta, { rolIds: [rolId], permisos: [] }), 403, 'acceso_del_propietario_protegido');
  });

  it('el alta termina cuando cambia su contraseña, tenga el rol que tenga', async () => {
    // El estado que antes dejaba el alta abierta para siempre.
    await comoPropietario('update core.usuario_roles set rol_id = $1 where usuario_id = $2', [
      rolId,
      alta.propietarioId,
    ]);

    await estrenar(entorno, 'duenaescurridiza');

    expect(await terminadaEn(alta.cuentaId)).not.toBeNull();
    const soporte = await soporteEn(entorno, alta.empresaId);
    const nuevo = { nombres: 'Otra', apellidos: 'Puerta', contrasena: TEMPORAL, empresaIds: [alta.empresaId] };
    esperarError(await soporte.post('/api/usuarios', nuevo), 403, 'soporte_solo_recupera_al_propietario');
  });
});

describe('las contraseñas temporales que quedan al terminar el alta', () => {
  it('dejan de servir, cierran las sesiones y la empresa pone otra', async () => {
    const alta = await darDeAlta(entorno, 'Pendientes', 'duenapendientes');
    const empleada = await crearPorSoporte(entorno, alta, 'Sinentrar');
    const sesionAbierta = await entrar(entorno, empleada.usuario, TEMPORAL);
    const sinContrasena = async (cliente: ClienteApi) =>
      (await cliente.get('/api/usuarios')).cuerpo.find((u: { id: string }) => u.id === empleada.id).sinContrasena;
    const usuariosListo = async (cliente: ClienteApi) =>
      (await cliente.get('/api/puesta-en-marcha')).cuerpo.pasos.find(
        (p: { clave: string }) => p.clave === 'core.usuarios',
      ).hecho;

    const propietario = await estrenar(entorno, 'duenapendientes');

    expect((await sesionAbierta.get('/api/sesion')).estado).toBe(401);
    const conLaTemporal = await entorno
      .nuevoCliente()
      .post('/api/autenticacion/iniciar-sesion', { usuario: empleada.usuario, contrasena: TEMPORAL });
    expect(conLaTemporal.estado).toBe(401);
    const [entrada] = await comoPropietario<{ anterior: Record<string, unknown> }>(
      'select anterior from core.auditoria where registro_id = $1 order by creado_en desc limit 1',
      [empleada.id],
    );
    expect(entrada!.anterior).toMatchObject({ anuladaAlTerminarElAlta: true, porSiMismo: false });
    expect(await sinContrasena(propietario)).toBe(true);
    expect(await usuariosListo(propietario)).toBe(false);
    const nueva = await propietario.put(`/api/usuarios/${empleada.id}/contrasena`, { contrasena: NUEVA });
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(204);
    expect(await sinContrasena(propietario)).toBe(false);
    expect(await usuariosListo(propietario)).toBe(true);
    await entrar(entorno, empleada.usuario, NUEVA);
  });
});

describe('el propietario que recibe una segunda cuenta', () => {
  let primera: Alta;
  let segunda: Alta;
  let enLaPrimera: ClienteApi;

  const elegir = (empresaId: string) => enLaPrimera.put('/api/sesion/empresa-activa', { empresaId });

  beforeAll(async () => {
    primera = await darDeAlta(entorno, 'Primera', 'duenadedos');
    enLaPrimera = await estrenar(entorno, 'duenadedos');
    segunda = await darDeAlta(entorno, 'Segunda', 'duenadedos');
  });

  it('sigue trabajando en la primera; el cambio se le pide solo al entrar a la nueva', async () => {
    expect((await enLaPrimera.get('/api/usuarios')).estado).toBe(200);

    const resumen = await elegir(segunda.empresaId);

    expect(resumen.cuerpo.usuario).toMatchObject({
      debeCambiarContrasena: true,
      contrasenaPendienteSoloAqui: true,
    });
    esperarError(await enLaPrimera.get('/api/usuarios'), 403, 'debe_cambiar_la_contrasena');
    expect((await elegir(primera.empresaId)).estado).toBe(200);
    expect((await enLaPrimera.get('/api/usuarios')).estado).toBe(200);
  });

  it('soporte la recupera porque es propietaria en ambas, con aviso y auditoría en cada una', async () => {
    const recuperada = await ponerPorSoporte(entorno, segunda, primera.propietarioId);
    expect(recuperada.estado, JSON.stringify(recuperada.cuerpo)).toBe(204);

    const entradas = await comoPropietario<{ cuenta: string; anterior: Record<string, unknown> }>(
      `select e.cuenta_id as cuenta, a.anterior from core.auditoria a join core.empresas e on e.id = a.empresa_id
        where a.registro_id = $1 and a.anterior->>'recuperacion' = 'true'`,
      [primera.propietarioId],
    );

    expect(entradas.map((e) => e.cuenta).sort()).toEqual([primera.cuentaId, segunda.cuentaId].sort());
  });

  it('y puede abrirle una tercera, porque lo puede recuperar en las que tiene', async () => {
    expect((await pedirAlta(entorno, 'Tercera de la dueña', 'duenadedos')).estado).toBe(201);
  });
});
