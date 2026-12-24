import type { FastifyInstance } from 'fastify';
import type { CalendarioDeLaDemo } from './calendario.js';
import { ClienteDeDemo, FalloDeDemo, SesionesDeDemo } from './cliente.js';
import { cargarComercio } from './comercio/cargar.js';
import { comprobarComercio } from './comercio/comprobar.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from './comercio/datos.js';
import { comprobarCuenta } from './comprobar-cuentas.js';
import { comprobarGuia } from './comprobar-guia.js';
import { CUENTAS_DE_DEMO } from './cuentas-datos.js';
import { cargarCuenta } from './cuentas.js';
import { cargarFinca } from './finca/cargar.js';
import { cargarOficina } from './oficina/cargar.js';
import { comprobarOficina } from './oficina/comprobar.js';
import { AUXILIAR, CONTADORA } from './oficina/datos.js';
import { comprobarFinca } from './finca/comprobar.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA, OFICINA_DE_LA_FINCA } from './finca/datos.js';

export interface CredencialesDeCarga {
  soporte: { usuario: string; contrasena: string };
  /** La de todos los usuarios de la demo. */
  contrasena: string;
}

/**
 * La comprobación: compara lo que ve cada usuario con lo diseñado y, con su calendario, las cifras de cada empresa
 * ya cargada.
 * @throws FalloDeDemo con todas las diferencias.
 */
export async function comprobar(sesiones: SesionesDeDemo, calendario?: CalendarioDeLaDemo): Promise<void> {
  const diferencias: string[] = [];
  for (const cuenta of CUENTAS_DE_DEMO) diferencias.push(...(await comprobarCuenta(cuenta, sesiones)));
  if (calendario) {
    diferencias.push(...(await comprobarComercio(await sesiones.de(DUENO_DEL_COMERCIO), calendario)));
    diferencias.push(...(await comprobarFinca(await sesiones.de(DUENA_DE_LA_FINCA), calendario)));
    diferencias.push(...(await comprobarOficina(await sesiones.de(CONTADORA), calendario)));
    diferencias.push(...(await comprobarGuia(sesiones)));
  }
  if (diferencias.length > 0) throw new FalloDeDemo(`La comprobación no pasa:\n${diferencias.join('\n')}`);
}

interface Cargadores {
  sesiones: SesionesDeDemo;
  soporte: ClienteDeDemo;
  contrasena: string;
}

/** El comercio, la finca y la oficina, en ese orden. */
async function cargarLasEmpresas(
  { sesiones, soporte, contrasena }: Cargadores,
  calendario: CalendarioDeLaDemo,
): Promise<void> {
  const dueno = await sesiones.de(DUENO_DEL_COMERCIO);
  const cajera = await sesiones.de(CAJERA_DEL_COMERCIO);
  await cargarComercio({ dueno, cajera, soporte }, calendario);
  const finca = {
    duena: await sesiones.de(DUENA_DE_LA_FINCA),
    oficina: await sesiones.de(OFICINA_DE_LA_FINCA),
    caporal: await sesiones.de(CAPORAL_DE_LA_FINCA),
  };
  await cargarFinca({ ...finca, soporte, contrasena }, calendario);
  const contadora = await sesiones.de(CONTADORA);
  await cargarOficina({ contadora, auxiliar: await sesiones.de(AUXILIAR), soporte }, calendario);
}

/**
 * Carga la demo en la aplicación ya armada (no decide a qué base se conecta) y la comprueba. Sin calendario solo
 * quedan las cuentas vacías. Cada paso de la demo (comercio, finca y oficina) suma aquí su carga y su comprobación.
 */
export async function cargarDemo(
  app: FastifyInstance,
  credenciales: CredencialesDeCarga,
  calendario?: CalendarioDeLaDemo,
): Promise<SesionesDeDemo> {
  const soporte = new ClienteDeDemo(app);
  await soporte.iniciarSesion(credenciales.soporte.usuario, credenciales.soporte.contrasena);
  const sesiones = new SesionesDeDemo(app, credenciales.contrasena);
  for (const cuenta of CUENTAS_DE_DEMO) {
    await cargarCuenta(cuenta, { soporte, sesiones, contrasena: credenciales.contrasena });
  }
  if (calendario) await cargarLasEmpresas({ sesiones, soporte, contrasena: credenciales.contrasena }, calendario);
  await comprobar(sesiones, calendario);
  return sesiones;
}
