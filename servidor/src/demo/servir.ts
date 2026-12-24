import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { BasesDeDemo } from './bases.js';
import { EXPLICACION_DEL_CELULAR } from './celular.js';
import { NOMBRES_DE_CUENTAS_DE_DEMO } from './cuentas-datos.js';
import {
  aplicarEntorno,
  BarreraDeDemo,
  BASE_DE_COPIA,
  BASE_DE_DEMO,
  CARPETA_DEL_CLIENTE,
  PUERTO_DE_DEMO,
  RUTA_DE_INSTALACION,
  URL_DE_DEMO,
} from './entorno.js';
import { exigirCargada, type Orden } from './ordenes.js';
import { exigirPuertoLibre } from './puerto.js';

/** Compila la PWA sin revisar los tipos (eso es de la revisión): sin ella solo respondería `/api`. */
function compilarCliente(): void {
  const vite = createRequire(join(CARPETA_DEL_CLIENTE, 'package.json')).resolve('vite/package.json');
  const resultado = spawnSync(process.execPath, [join(dirname(vite), 'bin', 'vite.js'), 'build'], {
    cwd: CARPETA_DEL_CLIENTE,
    stdio: 'inherit',
  });
  if (resultado.status === 0) return;
  throw new BarreraDeDemo('No se pudo compilar el cliente. Corra: npm run construir -w cliente, y repita.');
}

/**
 * API y PWA juntas, solo en este equipo y sin lo que hace `principal.ts` (correo, Banguat, depuraciones). Retiene
 * una conexión a la base para que reponer y borrar se nieguen mientras está abierta.
 */
export async function servir({ entorno, avisar }: Orden, bases = new BasesDeDemo(entorno)): Promise<void> {
  await bases.exigirSoloDeDemo(NOMBRES_DE_CUENTAS_DE_DEMO, [BASE_DE_DEMO]);
  await exigirCargada(bases);
  if (!(await bases.existe(BASE_DE_COPIA))) {
    throw new BarreraDeDemo('La última carga quedó a medias: repita npm run demo:cargar -w servidor.');
  }
  if (!existsSync(RUTA_DE_INSTALACION)) throw new BarreraDeDemo('Falta la configuración: repita demo:cargar.');
  await exigirPuertoLibre(PUERTO_DE_DEMO);
  compilarCliente();
  aplicarEntorno(entorno, 'development');
  const { construirAplicacionDeDemo } = await import('./en-la-base.js');
  const app = await construirAplicacionDeDemo();
  const soltar = await bases.retener(BASE_DE_DEMO);
  await app.listen({ port: PUERTO_DE_DEMO, host: '127.0.0.1' });
  const cerrar = () => void Promise.all([app.close(), soltar()]).then(() => process.exit(0));
  process.once('SIGINT', cerrar);
  process.once('SIGTERM', cerrar);
  avisar(`Demo abierta en ${URL_DE_DEMO} (Ctrl+C para cerrarla).\n\n${EXPLICACION_DEL_CELULAR}`);
}
