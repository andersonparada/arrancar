import { randomBytes } from 'node:crypto';
import { construirAplicacion } from '../aplicacion.js';
import { configuracion } from '../configuracion.js';
import { grupoConexiones } from '../modulos/core/base-datos/conexion.js';
import { migrarModulos } from '../modulos/core/base-datos/migrador.js';
import { sembrarSuperacceso } from '../modulos/core/identidad/sembrar-superacceso.js';
import { definicionesModulos } from '../modulos/indice.js';
import { cargarDemo, comprobar } from './carga.js';
import { SesionesDeDemo } from './cliente.js';

/**
 * Lo que necesita la aplicación ya configurada: solo se importa **después** de `aplicarEntorno`, porque al
 * importarse lee las variables y abre el grupo de conexiones.
 */
async function conLaAplicacion(trabajo: (app: Awaited<ReturnType<typeof construirAplicacion>>) => Promise<void>) {
  const app = await construirAplicacion();
  try {
    await app.ready();
    await trabajo(app);
  } finally {
    await app.close();
    await grupoConexiones.end();
  }
}

export { construirAplicacion };

/** Migra, siembra un soporte con una contraseña que nadie conoce, carga y comprueba. */
export async function cargarEnLaBase(contrasena: string): Promise<void> {
  const soporte = { usuario: 'soportedemo', contrasena: randomBytes(24).toString('base64url') };
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await conLaAplicacion(async (app) => {
    await sembrarSuperacceso({ ...soporte, urlDelPropietario: configuracion.DATABASE_URL_PROPIETARIO! });
    await cargarDemo(app, { soporte, contrasena });
  });
}

export async function comprobarLaBase(contrasena: string): Promise<void> {
  await conLaAplicacion((app) => comprobar(new SesionesDeDemo(app, contrasena)));
}
