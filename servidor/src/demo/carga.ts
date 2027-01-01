import type { FastifyInstance } from 'fastify';
import type { CalendarioDeLaDemo } from './calendario.js';
import { cargarCarniceria } from './carniceria/cargar.js';
import { comprobarCarniceria } from './carniceria/comprobar.js';
import { CAJERA_DE_LA_CARNICERIA, CORTE_DE_LA_CARNICERIA, DUENO_DE_LA_CARNICERIA } from './carniceria/datos.js';
import { ClienteDeDemo, FalloDeDemo, SesionesDeDemo } from './cliente.js';
import { cargarComercio } from './comercio/cargar.js';
import { comprobarComercio } from './comercio/comprobar.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from './comercio/datos.js';
import { comprobarCuenta } from './comprobar-cuentas.js';
import { comprobarGuia } from './comprobar-guia.js';
import { cuentasDeLaCarga } from './cuentas-datos.js';
import { cargarCuenta } from './cuentas.js';
import { cargarFinca } from './finca/cargar.js';
import { cargarOficina } from './oficina/cargar.js';
import { comprobarOficina } from './oficina/comprobar.js';
import { AUXILIAR, CONTADORA } from './oficina/datos.js';
import { comprobarFinca } from './finca/comprobar.js';
import { cargarQueseria } from './queseria/cargar.js';
import { comprobarQueseria } from './queseria/comprobar.js';
import { DUENA_DE_LA_QUESERIA } from './queseria/datos.js';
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
  const cuentas = cuentasDeLaCarga(calendario?.conQueseria, calendario?.conCarniceria);
  for (const cuenta of cuentas) diferencias.push(...(await comprobarCuenta(cuenta, sesiones)));
  if (calendario) {
    diferencias.push(...(await comprobarComercio(await sesiones.de(DUENO_DEL_COMERCIO), calendario)));
    diferencias.push(...(await comprobarFinca(await sesiones.de(DUENA_DE_LA_FINCA), calendario)));
    diferencias.push(...(await comprobarOficina(await sesiones.de(CONTADORA), calendario)));
    if (calendario.conQueseria) {
      diferencias.push(...(await comprobarQueseria(await sesiones.de(DUENA_DE_LA_QUESERIA), calendario)));
    }
    if (calendario.conCarniceria) {
      diferencias.push(...(await comprobarCarniceria(await sesiones.de(DUENO_DE_LA_CARNICERIA), calendario)));
    }
    diferencias.push(...(await comprobarGuia(sesiones, cuentas)));
  }
  if (diferencias.length > 0) throw new FalloDeDemo(`La comprobación no pasa:\n${diferencias.join('\n')}`);
}

interface Cargadores {
  sesiones: SesionesDeDemo;
  soporte: ClienteDeDemo;
  contrasena: string;
}

type CargaDeEmpresa = (cargadores: Cargadores, calendario: CalendarioDeLaDemo) => Promise<void>;

const comercio: CargaDeEmpresa = async ({ sesiones, soporte }, calendario) => {
  const dueno = await sesiones.de(DUENO_DEL_COMERCIO);
  await cargarComercio({ dueno, cajera: await sesiones.de(CAJERA_DEL_COMERCIO), soporte }, calendario);
};

const finca: CargaDeEmpresa = async ({ sesiones, soporte, contrasena }, calendario) => {
  const actores = {
    duena: await sesiones.de(DUENA_DE_LA_FINCA),
    oficina: await sesiones.de(OFICINA_DE_LA_FINCA),
    caporal: await sesiones.de(CAPORAL_DE_LA_FINCA),
  };
  await cargarFinca({ ...actores, soporte, contrasena }, calendario);
};

const oficina: CargaDeEmpresa = async ({ sesiones, soporte }, calendario) => {
  const contadora = await sesiones.de(CONTADORA);
  await cargarOficina({ contadora, auxiliar: await sesiones.de(AUXILIAR), soporte }, calendario);
};

const queseria: CargaDeEmpresa = async ({ sesiones, soporte }, calendario) => {
  await cargarQueseria({ duena: await sesiones.de(DUENA_DE_LA_QUESERIA), soporte }, calendario);
};

const carniceria: CargaDeEmpresa = async ({ sesiones, soporte }, calendario) => {
  const actores = {
    dueno: await sesiones.de(DUENO_DE_LA_CARNICERIA),
    corte: await sesiones.de(CORTE_DE_LA_CARNICERIA),
    cajera: await sesiones.de(CAJERA_DE_LA_CARNICERIA),
  };
  await cargarCarniceria({ ...actores, soporte }, calendario);
};

/** El comercio, la finca y la oficina, en ese orden; la quesería y la carnicería, solo si se pidieron, al final. */
export const cargasDeEmpresas = ({ conQueseria, conCarniceria }: CalendarioDeLaDemo): [string, CargaDeEmpresa][] => [
  ['comercio', comercio],
  ['finca', finca],
  ['oficina', oficina],
  ...(conQueseria ? [['queseria', queseria] satisfies [string, CargaDeEmpresa]] : []),
  ...(conCarniceria ? [['carniceria', carniceria] satisfies [string, CargaDeEmpresa]] : []),
];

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
  for (const cuenta of cuentasDeLaCarga(calendario?.conQueseria, calendario?.conCarniceria)) {
    await cargarCuenta(cuenta, { soporte, sesiones, contrasena: credenciales.contrasena });
  }
  const cargadores = { sesiones, soporte, contrasena: credenciales.contrasena };
  for (const [, cargar] of calendario ? cargasDeEmpresas(calendario) : []) await cargar(cargadores, calendario!);
  await comprobar(sesiones, calendario);
  return sesiones;
}
