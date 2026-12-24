import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Las dos únicas bases que la demo crea, copia y borra. Sin opción para cambiarlas. */
export const BASE_DE_DEMO = 'arrancar_demo';
export const BASE_DE_COPIA = 'arrancar_demo_copia';
export const BASES_DE_DEMO = [BASE_DE_DEMO, BASE_DE_COPIA] as const;
export type BaseDeDemo = (typeof BASES_DE_DEMO)[number];

export const PUERTO_DE_DEMO = 3110;
export const URL_DE_DEMO = `http://localhost:${PUERTO_DE_DEMO}`;

export const CARPETA_DEL_SERVIDOR = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
export const CARPETA_DE_DEMO = resolve(CARPETA_DEL_SERVIDOR, 'almacenamiento-demo');
export const CARPETA_DE_ARCHIVOS = resolve(CARPETA_DE_DEMO, 'archivos');
export const RUTA_DE_INSTALACION = resolve(CARPETA_DE_DEMO, 'instalacion.json');
export const RUTA_DEL_CALENDARIO = resolve(CARPETA_DE_DEMO, 'calendario.json');
export const RUTA_DE_LA_HOJA = resolve(CARPETA_DE_DEMO, 'hoja-para-la-reunion.md');
export const CARPETA_DEL_CLIENTE = resolve(CARPETA_DEL_SERVIDOR, '..', 'cliente');

const SERVIDORES_LOCALES: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);
const LARGO_MINIMO_DE_CONTRASENA = 12;
/** Del `.env` de desarrollo no pasan a la demo: ni correo, ni soporte, ni llaves. */
const VARIABLES_QUE_SE_QUITAN = [
  'SUPERACCESO_USUARIO',
  'SUPERACCESO_CONTRASENA',
  'CLAVE_SECRETOS',
  'CLAVE_SECRETOS_ANTERIOR',
  'CORREO_DESARROLLO_SERVIDOR',
  'CORREO_PERMITIR_RED_INTERNA',
];

/** Una barrera contra tocar lo que no es de la demo (B1 a B7 del diseño). */
export class BarreraDeDemo extends Error {}

export interface EntornoDeDemo {
  /** Conexiones del `.env` de desarrollo: de ellas solo se toman el servidor y el usuario. */
  urlDeAplicacion: string;
  urlDePropietario: string;
  contrasena: string;
}

/** La misma conexión apuntando a otra base. */
export function conBase(url: string, base: string): string {
  const nueva = new URL(url);
  nueva.pathname = `/${base}`;
  return nueva.toString();
}

/** B3. @throws BarreraDeDemo si el nombre no es exactamente uno de los dos de la demo. */
export function exigirBaseDeDemo(base: string): BaseDeDemo {
  const conocida = BASES_DE_DEMO.find((propia) => propia === base);
  if (!conocida) throw new BarreraDeDemo(`«${base}» no es una base de la demo: no se toca.`);
  return conocida;
}

/**
 * B3 al momento de escribir: la configuración que la aplicación **ya leyó** apunta, en sus dos conexiones, a la
 * base de trabajo de la demo. No depende de que las importaciones hayan ocurrido en el orden correcto.
 * @throws BarreraDeDemo
 */
export function exigirAplicacionEnLaDemo(direcciones: {
  DATABASE_URL?: string | undefined;
  DATABASE_URL_PROPIETARIO?: string | undefined;
}): void {
  for (const nombre of ['DATABASE_URL', 'DATABASE_URL_PROPIETARIO'] as const) {
    const url = direcciones[nombre];
    const { pathname, search } = new URL(url && URL.canParse(url) ? url : 'postgres://falta');
    if (pathname === `/${BASE_DE_DEMO}` && search === '') continue;
    throw new BarreraDeDemo(`La aplicación no quedó apuntando a ${BASE_DE_DEMO} (${nombre}): no se toca nada.`);
  }
}

/** B2: la conexión es de este equipo y no trae parámetros, que podrían cambiar el servidor o la base. */
function servidorLocalDe(nombre: string, url: string | undefined): string {
  if (!url || !URL.canParse(url)) throw new BarreraDeDemo(`Falta ${nombre} en el .env o no es una dirección válida.`);
  const { protocol, hostname, port, search } = new URL(url);
  if (!protocol.startsWith('postgres') || !SERVIDORES_LOCALES.has(hostname) || search !== '') {
    throw new BarreraDeDemo(`${nombre} debe ser de PostgreSQL en este equipo (localhost) y sin parámetros.`);
  }
  return `${hostname}:${port || '5432'}`;
}

/**
 * Revisa las barreras que no necesitan conectarse (B1, B2 y B5) antes de cualquier otra cosa.
 * @throws BarreraDeDemo
 */
export function leerEntorno(variables: Readonly<Record<string, string | undefined>>): EntornoDeDemo {
  if (variables.NODE_ENV === 'production') throw new BarreraDeDemo('La demo no corre con NODE_ENV=production.');
  const { DATABASE_URL, DATABASE_URL_PROPIETARIO, DEMO_CONTRASENA = '' } = variables;
  const deAplicacion = servidorLocalDe('DATABASE_URL', DATABASE_URL);
  const dePropietario = servidorLocalDe('DATABASE_URL_PROPIETARIO', DATABASE_URL_PROPIETARIO);
  if (deAplicacion !== dePropietario) {
    throw new BarreraDeDemo('DATABASE_URL y DATABASE_URL_PROPIETARIO deben ser del mismo servidor y puerto.');
  }
  if (DEMO_CONTRASENA.length < LARGO_MINIMO_DE_CONTRASENA) {
    throw new BarreraDeDemo(`Defina DEMO_CONTRASENA (mínimo ${LARGO_MINIMO_DE_CONTRASENA} caracteres) en el .env.`);
  }
  return {
    urlDeAplicacion: DATABASE_URL!,
    urlDePropietario: DATABASE_URL_PROPIETARIO!,
    contrasena: DEMO_CONTRASENA,
  };
}

/** Las variables con que corre la aplicación de la demo. Debe llamarse antes de importarla. */
export function aplicarEntorno(
  entorno: EntornoDeDemo,
  modo: 'test' | 'development',
  destino: NodeJS.ProcessEnv = process.env,
): void {
  for (const variable of VARIABLES_QUE_SE_QUITAN) delete destino[variable];
  Object.assign(destino, {
    NODE_ENV: modo,
    DATABASE_URL: conBase(entorno.urlDeAplicacion, BASE_DE_DEMO),
    DATABASE_URL_PROPIETARIO: conBase(entorno.urlDePropietario, BASE_DE_DEMO),
    RUTA_ALMACENAMIENTO: CARPETA_DE_ARCHIVOS,
    RUTA_CONFIG_INSTALACION: RUTA_DE_INSTALACION,
    RUTA_CLIENTE: resolve(CARPETA_DEL_CLIENTE, 'dist'),
    URL_PUBLICA: URL_DE_DEMO,
    PUERTO: String(PUERTO_DE_DEMO),
    DEPURAR_HUERFANOS: 'false',
    CARGAR_TIPOS_DE_CAMBIO: 'false',
    // Puerto 9: nada de la demo llega al Banguat.
    URL_TIPO_DE_CAMBIO_BANGUAT: 'http://127.0.0.1:9/TipoCambio.asmx',
  });
}
