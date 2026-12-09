import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const CAJAS = '/api/cuentas-por-cobrar/cajas';
const ACCESOS = `${CAJAS}/accesos`;
const AUTORIZACIONES = '/api/cuentas-por-cobrar/autorizaciones';
const P = 'cuentas-por-cobrar';
const HASH = 'e'.repeat(64);

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let ana: ClienteApi;
let beto: ClienteApi;
let usuarioDeLaVictima: string;
let usuarioDeOtraCuenta: string;
let idDeBeto: string;
let idDeLaVictima: string;

const sesion = async (cliente: ClienteApi) =>
  (await cliente.get('/api/sesion')).cuerpo.usuario as { id: string; usuario: string };
const nuevaCaja = async (nombre: string) =>
  (await ana.post(CAJAS, { nombre, localidadId: null, bodegaId: null, activa: true })).cuerpo.id as string;

const pedir = (cliente: ClienteApi, cajaId: string, cambios: Record<string, unknown> = {}) =>
  cliente.post(AUTORIZACIONES, {
    cajaId,
    accion: 'anular_venta',
    usuario: usuarioDeLaVictima,
    contrasena: 'contrasena-equivocada',
    monto: null,
    hashDeOperacion: HASH,
    ...cambios,
  });

/** Una caja de Ana, con la víctima y Beto con acceso. */
const cajaCompartida = async (nombre: string) => {
  const cajaId = await nuevaCaja(nombre);
  cajasDeBeto.push(cajaId);
  await cuenta.propietario.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: cajasDeBeto });
  cajasDeLaVictima.push(cajaId);
  await cuenta.propietario.put(`${ACCESOS}/${idDeLaVictima}`, { cajaIds: cajasDeLaVictima });
  return cajaId;
};
const cajasDeBeto: string[] = [];
const cajasDeLaVictima: string[] = [];

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Credenciales',
    usuario: 'propietariocredenciales',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  ajena = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Otra cuenta',
    usuario: 'propietariootracuenta',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  const cajero = [`${P}.cajas.ver`, `${P}.cajas.crear`, `${P}.turnos.ver`];
  const nuevo = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Prueba', permisos });
  ana = await nuevo('Ana', cajero);
  beto = await nuevo('Beto', cajero);
  const victima = await nuevo('Victima', [`${P}.ventas.anular`]);
  const deOtraCuenta = await crearUsuarioConPermisos(entorno, ajena, {
    nombres: 'Forastero',
    apellidos: 'Prueba',
    permisos: [`${P}.ventas.anular`],
  });
  idDeBeto = (await sesion(beto)).id;
  ({ id: idDeLaVictima, usuario: usuarioDeLaVictima } = await sesion(victima));
  usuarioDeOtraCuenta = (await sesion(deOtraCuenta)).usuario;
});

describe('la credencial de otra persona no se puede usar para adivinar contraseñas', () => {
  it('una credencial válida de otra cuenta responde igual que una contraseña mala (CWE-204)', async () => {
    const cajaId = await cajaCompartida('Caja de las pistas');

    const mala = await pedir(ana, cajaId);
    const deOtraCuenta = await pedir(ana, cajaId, { usuario: usuarioDeOtraCuenta, contrasena: CONTRASENA_DE_PRUEBA });

    expect(deOtraCuenta.estado).toBe(mala.estado);
    expect(deOtraCuenta.cuerpo.error.codigo).toBe('credencial_incorrecta');
    expect(deOtraCuenta.cuerpo.error).toEqual(mala.cuerpo.error);
  });

  it('12 intentos a la vez para la misma caja y usuario: solo 5 se prueban, el resto recibe 429', async () => {
    const cajaId = await cajaCompartida('Caja de la ráfaga');

    const respuestas = await Promise.all(Array.from({ length: 12 }, () => pedir(cuenta.propietario, cajaId)));

    const codigos = respuestas.map((r) => r.cuerpo.error.codigo as string);
    expect(codigos.filter((c) => c === 'credencial_incorrecta')).toHaveLength(5);
    expect(codigos.filter((c) => c === 'demasiados_intentos_de_credencial')).toHaveLength(7);
  });

  it('rotar de caja y de solicitante no da más intentos: el usuario tiene un tope global por hora', async () => {
    const cajas = [await cajaCompartida('Caja 1'), await cajaCompartida('Caja 2'), await cajaCompartida('Caja 3')];
    const probar = async (cliente: ClienteApi, intentos: number) => {
      for (let i = 0; i < intentos; i++) await pedir(cliente, cajas[i % 3]!);
    };
    await probar(ana, 7);
    await probar(beto, 7);
    await probar(cuenta.propietario, 3);

    const cajaNueva = await cajaCompartida('Caja nueva');
    const respuesta = await pedir(ana, cajaNueva);

    expect(respuesta.estado).toBe(429);
    expect(respuesta.cuerpo.error.codigo).toBe('demasiados_intentos_de_credencial');
  });
});
