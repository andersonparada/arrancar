import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { construirAplicacion } from '../aplicacion.js';
import { configuracion } from '../configuracion.js';
import { grupoConexiones } from '../modulos/core/base-datos/conexion.js';
import { migrarModulos } from '../modulos/core/base-datos/migrador.js';
import { sembrarSuperacceso } from '../modulos/core/identidad/sembrar-superacceso.js';
import { definicionesModulos } from '../modulos/indice.js';
import type { CalendarioDeLaDemo } from './calendario.js';
import { cargarDemo, comprobar } from './carga.js';
import { SesionesDeDemo } from './cliente.js';
import { CARPETA_DE_DEMO, exigirAplicacionEnLaDemo, RUTA_DE_LA_HOJA } from './entorno.js';
import { armarHoja } from './hoja/hoja.js';
import { libroDeCuentas } from './oficina/nomenclatura.js';

/*
 * Lo que necesita la aplicación ya configurada: este archivo solo se importa **después** de `aplicarEntorno`,
 * porque al importarse se leen las variables y se crea el grupo de conexiones. Cada entrada comprueba a qué base
 * quedó apuntando antes de armar la aplicación o escribir.
 */

/** @throws BarreraDeDemo si la configuración leída no es la de la demo. */
export async function construirAplicacionDeDemo(): ReturnType<typeof construirAplicacion> {
  exigirAplicacionEnLaDemo(configuracion);
  return construirAplicacion();
}

async function conLaAplicacion(trabajo: (app: Awaited<ReturnType<typeof construirAplicacion>>) => Promise<void>) {
  const app = await construirAplicacionDeDemo();
  try {
    await app.ready();
    await trabajo(app);
  } finally {
    await app.close();
    await grupoConexiones.end();
  }
}

/** Migra, siembra un soporte con una contraseña que nadie conoce, carga, comprueba y escribe la hoja de cifras. */
export async function cargarEnLaBase(contrasena: string, calendario: CalendarioDeLaDemo): Promise<void> {
  exigirAplicacionEnLaDemo(configuracion);
  const soporte = { usuario: 'soportedemo', contrasena: randomBytes(24).toString('base64url') };
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await conLaAplicacion(async (app) => {
    await sembrarSuperacceso({ ...soporte, urlDelPropietario: configuracion.DATABASE_URL_PROPIETARIO! });
    const sesiones = await cargarDemo(app, { soporte, contrasena }, calendario);
    await writeFile(RUTA_DE_LA_HOJA, await armarHoja(sesiones, calendario));
    // La nomenclatura que se importó a la oficina queda a mano, para enseñarla o reutilizarla.
    await writeFile(resolve(CARPETA_DE_DEMO, 'nomenclatura-de-la-oficina.xlsx'), await libroDeCuentas());
  });
}

export async function comprobarLaBase(contrasena: string, calendario: CalendarioDeLaDemo): Promise<void> {
  await conLaAplicacion((app) => comprobar(new SesionesDeDemo(app, contrasena), calendario));
}
