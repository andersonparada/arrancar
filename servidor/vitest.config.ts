import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { configDefaults, defineConfig } from 'vitest/config';
import { leerCodigo, pruebasQueNoExisten, repartirPruebas } from './src/pruebas-api/empaquetado/codigo-del-servidor.js';
import {
  carpetaDeLoCompilado,
  carpetaDelPaquete,
  RUTA_EMPAQUETADA,
  usarPaquete,
} from './src/pruebas-api/empaquetado/paquete.js';
import { trabajadoresPorOmision, validarCantidadDeWorkers } from './src/pruebas-api/paralelo/nombres-de-bases.js';

/** Con `--maxWorkers` manda la línea de órdenes; `globalSetup` crea tantas bases como workers resueltos. */
const workersDelEntorno = process.env.VITEST_MAX_WORKERS;
const maxWorkers =
  workersDelEntorno === undefined
    ? trabajadoresPorOmision()
    : validarCantidadDeWorkers(workersDelEntorno, 'VITEST_MAX_WORKERS');

/** Del `.env` de desarrollo solo se toma dónde está qpdf (cuando no está en `/usr/bin/qpdf`). */
const archivoEnv = new URL('../.env', import.meta.url);
const rutaQpdf = existsSync(archivoEnv) ? parseEnv(readFileSync(archivoEnv, 'utf8')).RUTA_QPDF : undefined;

const codigo = leerCodigo();
const perdidas = pruebasQueNoExisten(codigo, process.argv.slice(2), process.cwd());
if (perdidas.length > 0) throw new Error(`No existen estas pruebas: ${perdidas.join(', ')}`);
const paquete = carpetaDelPaquete(codigo);
process.env.PAQUETE_DE_LA_APLICACION = paquete;
// Node guarda ahí lo ya compilado del paquete y de las dependencias: cada proceso de pruebas arranca antes.
process.env.NODE_COMPILE_CACHE ??= carpetaDeLoCompilado(paquete);

/** Lo de todos los grupos. Cada uno lleva su `maxWorkers`: con `extends: false` no hereda el de la raíz. */
const comun = {
  environment: 'node' as const,
  maxWorkers,
  // En paralelo los núcleos se reparten entre workers: las pruebas pesadas necesitan más holgura.
  testTimeout: 30_000,
  hookTimeout: 60_000,
  setupFiles: ['./src/pruebas-api/paralelo/entorno-por-worker.ts'],
  env: {
    NODE_ENV: 'test',
    URL_PUBLICA: 'http://localhost:5180',
    // Las pruebas nunca llegan al Banguat real: el puerto 9 rechaza la conexión al instante.
    URL_TIPO_DE_CAMBIO_BANGUAT: 'http://127.0.0.1:9/TipoCambio.asmx',
    // Llave fija solo de pruebas para cifrar la contraseña del servidor de correo.
    CLAVE_SECRETOS: 'kK6Yh4OfNHcE6AmUHPRSLMxubql1WgrHt+/SUhX832c=',
    ...(rutaQpdf ? { RUTA_QPDF: rutaQpdf } : {}),
  },
};
const { empaquetadas, conSustitutos } = repartirPruebas(codigo);
const enFuentes = (rutas: readonly string[]): string[] => rutas.map((ruta) => `src/${ruta}`);
/**
 * Lo que comparten las que usan PostgreSQL: una base por worker (`globalSetup` las crea y `setupFiles` apunta cada worker a la
 * suya). Node carga el paquete directamente, sin pasar por Vite.
 */
const conBase = {
  ...comun,
  globalSetup: ['./src/pruebas-api/paralelo/preparar-corrida.ts'],
  server: { deps: { external: [RUTA_EMPAQUETADA] } },
};

export default defineConfig({
  test: {
    maxWorkers,
    projects: [
      {
        extends: false,
        plugins: [usarPaquete(paquete)],
        test: { ...conBase, name: 'aplicacion', include: enFuentes(empaquetadas) },
      },
      // Sustituyen un módulo con `vi.mock`: usan los fuentes, y el paquete solo para preparar las bases.
      {
        extends: false,
        plugins: [usarPaquete(paquete, /\/pruebas-api\/paralelo\//)],
        test: { ...conBase, name: 'sustitutos', include: enFuentes(conSustitutos) },
      },
      // Sin PostgreSQL: solo cargan lo que prueban, y por eso no se preparan bases para ellas.
      {
        extends: false,
        test: {
          ...comun,
          // Si una prueba con base cayera aquí por error, falla al conectarse en vez de usar bases sin preparar.
          env: { ...comun.env, SERVIDOR_BD_PRUEBAS: '127.0.0.1:9' },
          name: 'modulos',
          include: ['src/**/*.prueba.ts'],
          exclude: [...configDefaults.exclude, ...enFuentes([...empaquetadas, ...conSustitutos])],
        },
      },
    ],
  },
});
