/** ALTA-4: la contraseña que una persona le pone a otra es temporal; mientras no la cambie, no autoriza nada. */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi, Respuesta } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { CONTRASENA_DE_PRUEBA, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { entrar, esperarError, NUEVA, PROPIA } from './soporte/fin-del-alta.js';

const P = 'cuentas-por-cobrar';
const AUTORIZACIONES = `/api/${P}/autorizaciones`;
const MIGRACION = new URL('../modulos/core/migraciones/0052_contrasena_ajena_temporal.sql', import.meta.url);
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let cajaId: string;
let julio: { id: string; usuario: string };

/** La dueña intenta lo que solo otra persona le puede autorizar, con las credenciales escritas. */
const autorizar = (usuario: string, contrasena: string): Promise<Respuesta> =>
  cuenta.propietario.post(AUTORIZACIONES, {
    cajaId,
    accion: 'cobro_directo_sobre_tope',
    usuario,
    contrasena,
    monto: '10.00',
    hashDeOperacion: 'a'.repeat(64),
  });
const quien = async (): Promise<string> =>
  (await cuenta.propietario.get(`${AUTORIZACIONES}/quien?cajaId=${cajaId}&accion=cobro_directo_sobre_tope`)).cuerpo
    .texto;
const marcaDe = async (usuarioId: string): Promise<boolean> =>
  (
    await comoPropietario<{ debe: boolean }>(
      'select debe_cambiar_contrasena as debe from core.usuarios where id = $1',
      [usuarioId],
    )
  )[0]!.debe;
const cambiarLaPropia = (cliente: ClienteApi, contrasenaActual: string, contrasena: string) =>
  cliente.put('/api/sesion/contrasena', { contrasena, contrasenaActual });

async function crear(nombres: string, rolIds: string[] = []): Promise<{ id: string; usuario: string }> {
  const datos = { nombres, apellidos: 'Temporal', contrasena: CONTRASENA_DE_PRUEBA, empresaIds: [cuenta.empresaId] };
  const creado = await cuenta.propietario.post('/api/usuarios', { ...datos, rolIds });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Finca de las contraseñas',
    usuario: 'duenatemporales',
    modulos: ['terceros', P],
  });
  cajaId = (await cuenta.propietario.get(`${AUTORIZACIONES}/caja`)).cuerpo.cajaId;
  const rol = await cuenta.propietario.post('/api/roles', { nombre: 'Autoriza', permisos: [`${P}.cobros.directo`] });
  julio = await crear('Julio', [rol.cuerpo.id]);
});

describe('la contraseña inicial', () => {
  it('no autoriza ni deja usar la aplicación hasta que la cambie; la ventana lo dice', async () => {
    const suyo = await entrar(entorno, julio.usuario, CONTRASENA_DE_PRUEBA);

    expect(await quien()).toContain('Julio Temporal (antes debe entrar y cambiar su contraseña)');
    esperarError(await autorizar(julio.usuario, CONTRASENA_DE_PRUEBA), 422, 'credencial_incorrecta');
    esperarError(await suyo.get(`/api/${P}/cajas`), 403, 'debe_cambiar_la_contrasena');
    expect((await suyo.get('/api/sesion')).cuerpo.usuario.debeCambiarContrasena).toBe(true);
  });

  it('no se puede repetir; al cambiarla queda sin marca y ya autoriza', async () => {
    const suyo = await entrar(entorno, julio.usuario, CONTRASENA_DE_PRUEBA);

    esperarError(await cambiarLaPropia(suyo, CONTRASENA_DE_PRUEBA, CONTRASENA_DE_PRUEBA), 400, 'contrasena_repetida');
    expect((await cambiarLaPropia(suyo, CONTRASENA_DE_PRUEBA, PROPIA)).estado).toBe(204);

    expect(await marcaDe(julio.id)).toBe(false);
    expect(await quien()).not.toContain('antes debe entrar');
    expect((await autorizar(julio.usuario, PROPIA)).estado).toBeLessThan(300);
  });
});

describe('cuando la dueña se la restablece', () => {
  it('vuelve a quedar pendiente, se cierran sus sesiones y ella sigue sin autoaprobarse', async () => {
    const suyo = await entrar(entorno, julio.usuario, PROPIA);

    const puesta = await cuenta.propietario.put(`/api/usuarios/${julio.id}/contrasena`, { contrasena: NUEVA });

    expect(puesta.estado, JSON.stringify(puesta.cuerpo)).toBe(204);
    expect((await suyo.get('/api/sesion')).estado).toBe(401);
    expect(await marcaDe(julio.id)).toBe(true);
    esperarError(await autorizar(julio.usuario, NUEVA), 422, 'credencial_incorrecta');
    esperarError(await autorizar(cuenta.usuario, CONTRASENA_DE_PRUEBA), 422, 'autoaprobacion_no_permitida');
  });
});

describe('la migración de las contraseñas que ya existían', () => {
  const sinMarca = (usuarioId: string) =>
    comoPropietario('update core.usuarios set debe_cambiar_contrasena = false where id = $1', [usuarioId]);

  it('marca la inicial, la puesta por otro y la que no consta; no la propia ni la de soporte', async () => {
    const inicial = await crear('Inicial');
    const propia = await crear('Propia');
    const suya = await entrar(entorno, propia.usuario, CONTRASENA_DE_PRUEBA);
    expect((await cambiarLaPropia(suya, CONTRASENA_DE_PRUEBA, PROPIA)).estado).toBe(204);
    const [sinRegistro] = await comoPropietario<{ id: string }>(
      `insert into core.usuarios (usuario, nombres, apellidos, hash_contrasena)
       values ('sinregistrotemporal', 'Sin', 'Registro', 'x') returning id`,
      [],
    );
    for (const id of [inicial.id, julio.id]) await sinMarca(id);

    await comoPropietario(readFileSync(MIGRACION, 'utf8'), []);

    expect(await Promise.all([inicial.id, julio.id, sinRegistro!.id, propia.id].map(marcaDe))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    const soporte = await comoPropietario<{ debe: boolean }>(
      'select debe_cambiar_contrasena as debe from core.usuarios where es_superacceso',
      [],
    );
    expect(soporte.filter(({ debe }) => debe)).toEqual([]);
  });
});
