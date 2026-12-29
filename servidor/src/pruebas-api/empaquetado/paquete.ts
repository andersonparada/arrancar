import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown, type Plugin as PluginDeRolldown, VERSION as VERSION_DE_ROLLDOWN } from 'rolldown';
import type { Plugin } from 'vitest/config';
import { type CodigoPorRuta, esDeLaAplicacion, FUENTES, leerCodigo } from './codigo-del-servidor.js';

const PAQUETES = resolve(FUENTES, '..', '..', 'node_modules', '.cache', 'arrancar', 'aplicacion-empaquetada');
/** Lo que decide cómo se empaqueta: si cambia, los paquetes ya hechos dejan de servir. */
const FORMA_DE_EMPAQUETAR = [
  VERSION_DE_ROLLDOWN,
  readFileSync(fileURLToPath(import.meta.url), 'utf8'),
  readFileSync(resolve(FUENTES, '..', 'tsconfig.json'), 'utf8'),
].join('\0');
const HORAS_SIN_USO = 3;

/** Los módulos que se importan del paquete los carga Node directamente, sin pasar por Vite. */
export const RUTA_EMPAQUETADA = /\/arrancar\/aplicacion-empaquetada\//;

/** Carpeta del paquete de este código. Su nombre es la huella del código: un cambio nunca usa el paquete anterior. */
export function carpetaDelPaquete(codigo: CodigoPorRuta): string {
  const huella = createHash('sha256').update(FORMA_DE_EMPAQUETAR);
  for (const [ruta, texto] of codigo) if (esDeLaAplicacion(ruta)) huella.update(`${ruta}\0${texto}\0`);
  return join(PAQUETES, huella.digest('hex').slice(0, 20));
}

/**
 * Donde Node guarda ya compilado lo del paquete. Va al lado y no dentro: una corrida sin base de datos crea esta carpeta
 * sin armar el paquete, y la siguiente lo daría por hecho.
 */
export const carpetaDeLoCompilado = (paquete: string): string => `${paquete}.compilado`;

/** En el paquete todo es un solo archivo: `import.meta.url` debe seguir diciendo dónde está el fuente. */
const urlDelFuente: PluginDeRolldown = {
  name: 'url-del-fuente',
  transform: {
    filter: { code: /import\.meta\.url/ },
    handler: (texto, ruta) => ({
      code: texto.replaceAll('import.meta.url', JSON.stringify(pathToFileURL(ruta).href)),
      map: null,
    }),
  },
};

/** Junta el código en un solo archivo, con una entrada por módulo para que cada `import` de las pruebas lo encuentre. */
async function armar(codigo: CodigoPorRuta, destino: string): Promise<void> {
  const rutas = [...codigo.keys()].filter(esDeLaAplicacion);
  // El orden de carga es el de producción: primero lo que alcanza `aplicacion.ts`.
  rutas.sort((a, b) => Number(b === 'aplicacion.ts') - Number(a === 'aplicacion.ts'));
  const armado = await rolldown({
    input: Object.fromEntries(rutas.map((ruta) => [ruta.slice(0, -3), join(FUENTES, ruta)])),
    platform: 'node',
    external: (id) => !/^[./]/.test(id),
    resolve: { extensionAlias: { '.js': ['.ts', '.js'] } },
    preserveEntrySignatures: 'strict',
    treeshake: false,
    plugins: [urlDelFuente],
  });
  await armado.write({
    dir: destino,
    format: 'esm',
    keepNames: true,
    sourcemap: true,
    entryFileNames: '[name].js',
    chunkFileNames: '[name].js',
    codeSplitting: { groups: [{ name: 'todo-el-codigo', test: /./ }] },
  });
}

/** Con el reloj adelantado (`probar-en-fecha.sh`) todo parece viejo, también lo que usa otra corrida: no se borra nada. */
function borrarPaquetesViejos(): void {
  if (process.env.DESFASE_DEL_RELOJ) return;
  const limite = Date.now() - HORAS_SIN_USO * 3_600_000;
  for (const nombre of readdirSync(PAQUETES)) {
    const carpeta = join(PAQUETES, nombre);
    if ((statSync(carpeta, { throwIfNoEntry: false })?.mtimeMs ?? limite) < limite)
      rmSync(carpeta, { recursive: true, force: true });
  }
}

/** Otra corrida pudo poner el mismo paquete mientras tanto: es igual, y entonces sobra este. */
function publicar(temporal: string, paquete: string): void {
  try {
    renameSync(temporal, paquete);
  } catch (error) {
    rmSync(temporal, { recursive: true, force: true });
    if (!existsSync(join(paquete, 'aplicacion.js'))) throw error;
  }
}

/**
 * Deja listo el paquete: lo arma si falta y borra los que nadie usa hace horas. Se arma aparte y se renombra al final,
 * así dos corridas a la vez no se pisan.
 * @throws Error si el código cambió mientras se armaba.
 */
export async function prepararPaquete(paquete: string): Promise<void> {
  mkdirSync(PAQUETES, { recursive: true });
  borrarPaquetesViejos();
  if (!existsSync(paquete)) {
    const temporal = `${paquete}.${process.pid}`;
    const codigo = leerCodigo();
    await armar(codigo, temporal);
    if (carpetaDelPaquete(codigo) !== paquete || carpetaDelPaquete(leerCodigo()) !== paquete) {
      rmSync(temporal, { recursive: true, force: true });
      throw new Error('El código del servidor cambió mientras se preparaban las pruebas: repita la corrida.');
    }
    publicar(temporal, paquete);
  }
  for (const carpeta of [paquete, carpetaDeLoCompilado(paquete)]) {
    if (existsSync(carpeta)) utimesSync(carpeta, new Date(), new Date());
  }
}

/**
 * Plugin de Vite: lo que las pruebas y sus apoyos (o solo los archivos de `quienes`) importan de la aplicación sale del paquete.
 * Su nombre lleva el paquete porque Vitest guarda en disco lo ya transformado y lo reconoce por los nombres de los plugins: con uno
 * fijo, tras cambiar el código las pruebas seguirían usando el paquete anterior.
 */
export function usarPaquete(paquete: string, quienes = /./): Plugin {
  return {
    name: `aplicacion-empaquetada ${basename(paquete)} ${quienes.source}`,
    enforce: 'pre',
    resolveId(origen, desde) {
      if (!desde || !quienes.test(desde) || !/^\.{1,2}\//.test(origen)) return null;
      const absoluta = resolve(dirname(desde.split('?')[0]!), origen);
      const ruta = relative(FUENTES, absoluta).replaceAll('\\', '/').replace(/\.js$/, '.ts');
      return esDeLaAplicacion(ruta) ? join(paquete, ruta.replace(/\.ts$/, '.js')) : null;
    },
  };
}
