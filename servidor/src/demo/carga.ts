import type { FastifyInstance } from 'fastify';
import { ClienteDeDemo, FalloDeDemo, SesionesDeDemo } from './cliente.js';
import { comprobarCuenta } from './comprobar-cuentas.js';
import { CUENTAS_DE_DEMO } from './cuentas-datos.js';
import { cargarCuenta } from './cuentas.js';

export interface CredencialesDeCarga {
  soporte: { usuario: string; contrasena: string };
  /** La de todos los usuarios de la demo. */
  contrasena: string;
}

/**
 * La comprobación: compara lo que ve cada usuario con lo diseñado.
 * @throws FalloDeDemo con todas las diferencias.
 */
export async function comprobar(sesiones: SesionesDeDemo): Promise<void> {
  const diferencias: string[] = [];
  for (const cuenta of CUENTAS_DE_DEMO) diferencias.push(...(await comprobarCuenta(cuenta, sesiones)));
  if (diferencias.length > 0) throw new FalloDeDemo(`La comprobación no pasa:\n${diferencias.join('\n')}`);
}

/**
 * Carga la demo en la aplicación ya armada (no decide a qué base se conecta) y la comprueba. Cada paso de la
 * demo (comercio, finca y oficina) suma aquí su carga y su comprobación.
 */
export async function cargarDemo(app: FastifyInstance, credenciales: CredencialesDeCarga): Promise<SesionesDeDemo> {
  const soporte = new ClienteDeDemo(app);
  await soporte.iniciarSesion(credenciales.soporte.usuario, credenciales.soporte.contrasena);
  const sesiones = new SesionesDeDemo(app, credenciales.contrasena);
  for (const cuenta of CUENTAS_DE_DEMO) {
    await cargarCuenta(cuenta, { soporte, sesiones, contrasena: credenciales.contrasena });
  }
  await comprobar(sesiones);
  return sesiones;
}
