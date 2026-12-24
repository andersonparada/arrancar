/**
 * SOP-1c: a quién recupera soporte después del alta y los avisos dentro de la aplicación. Se prueba como lo atacaría quien tiene el usuario de soporte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  NUEVA,
  PROPIA,
  crearPorSoporte,
  darDeAlta,
  esperarError,
  estrenar,
  ponerPorSoporte,
  terminadaEn,
  type Alta,
} from './soporte/fin-del-alta.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const SOLO_RECUPERA = 'soporte_solo_recupera_al_propietario';

async function darAccesoTotalPorSoporte(alta: Alta, usuarioId: string): Promise<void> {
  const soporte = await soporteEn(entorno, alta.empresaId);
  const [rol] = await comoPropietario<{ id: string }>(
    'select id from core.roles where cuenta_id = $1 and acceso_total',
    [alta.cuentaId],
  );
  const puesto = await soporte.put(`/api/usuarios/${usuarioId}/permisos`, { rolIds: [rol!.id], permisos: [] });
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(204);
}

const inicioDeSesion = (usuario: string, contrasena: string) =>
  entorno.nuevoCliente().post('/api/autenticacion/iniciar-sesion', { usuario, contrasena });

const correosA = async (direccion: string) =>
  (
    await comoPropietario<{ n: number }>(
      'select count(*)::int as n from core.destinatarios_de_correos where direccion = $1',
      [direccion],
    )
  )[0]!.n;

describe('el usuario con acceso total que soporte inventa y estrena durante el alta', () => {
  let alta: Alta;
  let inventado: { id: string; usuario: string };
  let comoInventado: ClienteApi;
  let propietario: ClienteApi;

  beforeAll(async () => {
    alta = await darDeAlta(entorno, 'Inventada', 'duenainventada');
    inventado = await crearPorSoporte(entorno, alta, 'Inventado');
    await darAccesoTotalPorSoporte(alta, inventado.id);
    comoInventado = await estrenar(entorno, inventado.usuario);
  });

  it('no termina el alta con su cambio de contraseña', async () => {
    expect(await terminadaEn(alta.cuentaId)).toBeNull();
  });

  it('al terminarla el propietario con su temporal, el inventado queda fuera', async () => {
    propietario = await estrenar(entorno, 'duenainventada');

    expect(await terminadaEn(alta.cuentaId)).not.toBeNull();
    expect((await comoInventado.get('/api/sesion')).estado).toBe(401);
    expect((await inicioDeSesion(inventado.usuario, PROPIA)).estado).toBe(401);
  });

  it('y soporte no lo puede recuperar, aunque tenga acceso total', async () => {
    esperarError(await ponerPorSoporte(entorno, alta, inventado.id), 403, SOLO_RECUPERA);
  });

  it('el propietario ve quiénes son y lo da por entendido él, no soporte', async () => {
    const { cuerpo } = await propietario.get('/api/sesion/avisos');
    expect(cuerpo.avisos).toHaveLength(1);
    expect(cuerpo.avisos[0]).toMatchObject({ suceso: 'fin_del_alta' });
    expect(cuerpo.personas.conAccesoTotal.join()).toContain(inventado.usuario);
    expect(cuerpo.personas.propietarioDelAlta).toContain('duenainventada');
    const ruta = `/api/sesion/avisos/${cuerpo.avisos[0].id}/entendido`;

    const soporte = await soporteEn(entorno, alta.empresaId);
    esperarError(await soporte.post(ruta), 403, 'sin_permiso');
    expect((await soporte.get('/api/sesion/avisos')).cuerpo.avisos).toEqual([]);
    expect((await propietario.get('/api/sesion/avisos')).cuerpo.avisos).toHaveLength(1);

    expect((await propietario.post(ruta)).estado).toBe(204);
    // Sigue a la vista, reducido y con la hora en que se marcó; la lista de personas ya no.
    const marcado = (await propietario.get('/api/sesion/avisos')).cuerpo;
    expect(marcado).toMatchObject({ personas: null, avisos: [{ suceso: 'fin_del_alta' }] });
    expect(marcado.avisos[0].entendidoEn).not.toBeNull();
  });
});

describe('el socio creado durante el alta', () => {
  let alta: Alta;
  let socio: { id: string; usuario: string };
  let propietario: ClienteApi;

  beforeAll(async () => {
    alta = await darDeAlta(entorno, 'Sociedad', 'duenasociedad');
    socio = await crearPorSoporte(entorno, alta, 'Socio');
    await darAccesoTotalPorSoporte(alta, socio.id);
    propietario = await estrenar(entorno, 'duenasociedad');
    const correo = await propietario.patch(`/api/usuarios/${alta.propietarioId}`, { correo: 'duena@ejemplo.com' });
    expect(correo.estado).toBeLessThan(300);
  });

  it('no lo recupera soporte mientras la empresa no le haya puesto contraseña', async () => {
    esperarError(await ponerPorSoporte(entorno, alta, socio.id), 403, SOLO_RECUPERA);
  });

  it('con la que le pone la empresa, sí; y el otro con acceso total recibe el aviso', async () => {
    const puesta = await propietario.put(`/api/usuarios/${socio.id}/contrasena`, { contrasena: NUEVA });
    expect(puesta.estado, JSON.stringify(puesta.cuerpo)).toBe(204);
    const antes = await correosA('duena@ejemplo.com');

    expect((await ponerPorSoporte(entorno, alta, socio.id)).estado).toBe(204);

    expect(await correosA('duena@ejemplo.com')).toBe(antes + 1);
    const { avisos } = (await propietario.get('/api/sesion/avisos')).cuerpo;
    expect(avisos[0]).toMatchObject({ suceso: 'recuperacion', motivo: 'La olvidó.', recuperacionAnteriorEn: null });
    expect(avisos[0].sobre).toContain(socio.usuario);
    expect(avisos[0].altaTerminadaEn).not.toBeNull();
  });

  it('el aviso siguiente dice que ya hubo una recuperación', async () => {
    expect((await ponerPorSoporte(entorno, alta, socio.id)).estado).toBe(204);

    const { avisos } = (await propietario.get('/api/sesion/avisos')).cuerpo;

    expect(avisos[0].recuperacionAnteriorEn).not.toBeNull();
  });

  it('a quien la empresa le quitó el acceso total no lo recupera, aunque sea el propietario del alta', async () => {
    const comoSocio = await estrenar(entorno, socio.usuario);
    const quitado = await comoSocio.put(`/api/usuarios/${alta.propietarioId}/permisos`, {
      rolIds: [],
      permisos: ['usuarios.ver'],
    });
    expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBe(204);

    esperarError(await ponerPorSoporte(entorno, alta, alta.propietarioId), 403, SOLO_RECUPERA);
  });
});
