import { expect } from 'vitest';
import type { ClienteApi, Respuesta } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { soporteEn } from './soporte-no-opera.js';

export const TEMPORAL = 'temporal-de-soporte';
export const PROPIA = 'la-que-solo-yo-conozco';
export const NUEVA = 'otra-que-solo-yo-conozco';

export interface Alta {
  cuentaId: string;
  empresaId: string;
  propietarioId: string;
}

export function esperarError(respuesta: Respuesta, estado: number, codigo: string): void {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  expect(respuesta.cuerpo.error.codigo).toBe(codigo);
}

/** Lo que pide soporte al dar de alta; con un `usuario` que ya existe, a él se le abre la cuenta. */
export const pedirAlta = (entorno: EntornoApi, nombre: string, usuario: string): Promise<Respuesta> =>
  entorno.soporte.post('/api/plataforma/cuentas', {
    nombreCuenta: nombre,
    empresa: { nombre: `Empresa de ${nombre}` },
    propietarioEsElDueno: false,
    propietario: { nombres: 'Persona', apellidos: nombre, usuario, contrasena: TEMPORAL },
  });

export async function darDeAlta(entorno: EntornoApi, nombre: string, usuario: string): Promise<Alta> {
  const alta = await pedirAlta(entorno, nombre, usuario);
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  const { cuenta, empresa, propietario } = alta.cuerpo;
  return { cuentaId: cuenta.id, empresaId: empresa.id, propietarioId: propietario.id };
}

export async function entrar(entorno: EntornoApi, usuario: string, contrasena: string): Promise<ClienteApi> {
  const cliente = entorno.nuevoCliente();
  await cliente.iniciarSesion(usuario, contrasena);
  // Sin esto, el límite de inicios de sesión se ve después, como un 401 que no dice su causa.
  expect(cliente.tieneSesion).toBe(true);
  await cliente.get('/api/sesion');
  return cliente;
}

/** El primer ingreso: cambia la temporal y vuelve a entrar. */
export async function estrenar(entorno: EntornoApi, usuario: string): Promise<ClienteApi> {
  const cliente = await entrar(entorno, usuario, TEMPORAL);
  const cambio = await cliente.put('/api/sesion/contrasena', { contrasena: PROPIA, contrasenaActual: TEMPORAL });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  return entrar(entorno, usuario, PROPIA);
}

export const terminadaEn = async (cuentaId: string) =>
  (
    await comoPropietario<{ alta_terminada_en: Date | null }>(
      'select alta_terminada_en from core.cuentas where id = $1',
      [cuentaId],
    )
  )[0]!.alta_terminada_en;

export async function ponerPorSoporte(entorno: EntornoApi, { empresaId }: Alta, usuarioId: string): Promise<Respuesta> {
  const soporte = await soporteEn(entorno, empresaId);
  return soporte.put(`/api/usuarios/${usuarioId}/contrasena`, { contrasena: TEMPORAL, motivo: 'La olvidó.' });
}

export async function crearPorSoporte(
  entorno: EntornoApi,
  { empresaId }: Alta,
  apellidos: string,
): Promise<{ id: string; usuario: string }> {
  const soporte = await soporteEn(entorno, empresaId);
  const datos = { nombres: 'Persona', apellidos, contrasena: TEMPORAL, empresaIds: [empresaId] };
  const creado = await soporte.post('/api/usuarios', datos);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo as { id: string; usuario: string };
}
