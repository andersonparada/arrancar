/** SOP-1c: lo que pasa al terminar el alta, y el propietario con más de una cuenta. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi, Respuesta } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const TEMPORAL = 'temporal-de-soporte';
const PROPIA = 'la-que-solo-yo-conozco';
const NUEVA = 'otra-que-solo-yo-conozco';

interface Alta {
  cuentaId: string;
  empresaId: string;
  propietarioId: string;
}

function esperarError(respuesta: Respuesta, estado: number, codigo: string): void {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  expect(respuesta.cuerpo.error.codigo).toBe(codigo);
}

async function darDeAlta(nombre: string, usuario: string): Promise<Alta> {
  const alta = await entorno.soporte.post('/api/plataforma/cuentas', {
    nombreCuenta: nombre,
    empresa: { nombre: `Empresa de ${nombre}` },
    propietarioEsElDueno: false,
    propietario: { nombres: 'Persona', apellidos: nombre, usuario, contrasena: TEMPORAL },
  });
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  const { cuenta, empresa, propietario } = alta.cuerpo;
  return { cuentaId: cuenta.id, empresaId: empresa.id, propietarioId: propietario.id };
}

async function entrar(usuario: string, contrasena: string): Promise<ClienteApi> {
  const cliente = entorno.nuevoCliente();
  await cliente.iniciarSesion(usuario, contrasena);
  await cliente.get('/api/sesion');
  return cliente;
}

/** El primer ingreso: cambia la temporal y vuelve a entrar. */
async function estrenar(usuario: string): Promise<ClienteApi> {
  const cliente = await entrar(usuario, TEMPORAL);
  const cambio = await cliente.put('/api/sesion/contrasena', { contrasena: PROPIA, contrasenaActual: TEMPORAL });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  return entrar(usuario, PROPIA);
}

const terminadaEn = async (cuentaId: string) =>
  (
    await comoPropietario<{ alta_terminada_en: Date | null }>(
      'select alta_terminada_en from core.cuentas where id = $1',
      [cuentaId],
    )
  )[0]!.alta_terminada_en;

async function ponerPorSoporte({ empresaId }: Alta, usuarioId: string): Promise<Respuesta> {
  const soporte = await soporteEn(entorno, empresaId);
  return soporte.put(`/api/usuarios/${usuarioId}/contrasena`, { contrasena: TEMPORAL, motivo: 'La olvidó.' });
}

async function crearPorSoporte({ empresaId }: Alta, apellidos: string): Promise<{ id: string; usuario: string }> {
  const soporte = await soporteEn(entorno, empresaId);
  const datos = { nombres: 'Persona', apellidos, contrasena: TEMPORAL, empresaIds: [empresaId] };
  const creado = await soporte.post('/api/usuarios', datos);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo as { id: string; usuario: string };
}

describe('durante el alta soporte reparte roles, pero no se escapa del final', () => {
  let alta: Alta;
  let rolId: string;

  beforeAll(async () => {
    alta = await darDeAlta('Escurridiza', 'duenaescurridiza');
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

    await estrenar('duenaescurridiza');

    expect(await terminadaEn(alta.cuentaId)).not.toBeNull();
    const soporte = await soporteEn(entorno, alta.empresaId);
    const nuevo = { nombres: 'Otra', apellidos: 'Puerta', contrasena: TEMPORAL, empresaIds: [alta.empresaId] };
    esperarError(await soporte.post('/api/usuarios', nuevo), 403, 'soporte_solo_recupera_al_propietario');
  });
});

describe('las contraseñas temporales que quedan al terminar el alta', () => {
  it('dejan de servir, cierran las sesiones y la empresa pone otra', async () => {
    const alta = await darDeAlta('Pendientes', 'duenapendientes');
    const empleada = await crearPorSoporte(alta, 'Sinentrar');
    const sesionAbierta = await entrar(empleada.usuario, TEMPORAL);

    const propietario = await estrenar('duenapendientes');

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
    const nueva = await propietario.put(`/api/usuarios/${empleada.id}/contrasena`, { contrasena: NUEVA });
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(204);
    await entrar(empleada.usuario, NUEVA);
  });
});

describe('el propietario que recibe una segunda cuenta', () => {
  let primera: Alta;
  let segunda: Alta;
  let enLaPrimera: ClienteApi;

  const elegir = (empresaId: string) => enLaPrimera.put('/api/sesion/empresa-activa', { empresaId });

  beforeAll(async () => {
    primera = await darDeAlta('Primera', 'duenadedos');
    enLaPrimera = await estrenar('duenadedos');
    segunda = await darDeAlta('Segunda', 'duenadedos');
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
    const recuperada = await ponerPorSoporte(segunda, primera.propietarioId);
    expect(recuperada.estado, JSON.stringify(recuperada.cuerpo)).toBe(204);

    const entradas = await comoPropietario<{ cuenta: string; anterior: Record<string, unknown> }>(
      `select e.cuenta_id as cuenta, a.anterior from core.auditoria a join core.empresas e on e.id = a.empresa_id
        where a.registro_id = $1 and a.anterior->>'recuperacion' = 'true'`,
      [primera.propietarioId],
    );

    expect(entradas.map((e) => e.cuenta).sort()).toEqual([primera.cuentaId, segunda.cuentaId].sort());
  });

  it('pero no a quien en alguna de sus cuentas es solo empleado', async () => {
    const otra = await darDeAlta('Tercera', 'duenatercera');
    const empleada = await crearPorSoporte(otra, 'Compartida');
    await darDeAlta('Cuarta', empleada.usuario);

    esperarError(await ponerPorSoporte(otra, empleada.id), 422, 'usuario_de_varias_cuentas');
  });
});
