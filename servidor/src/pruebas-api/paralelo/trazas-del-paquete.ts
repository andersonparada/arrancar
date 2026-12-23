import { readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { dirname, resolve } from 'node:path';

const DEL_PAQUETE = /\/arrancar\/aplicacion-empaquetada\/[0-9a-f]+\/todo-el-codigo\.js$/;
let mapa: SourceMap | undefined;

/** El mismo punto de la traza, dicho con el archivo y la línea del fuente. */
function delFuente(marco: NodeJS.CallSite): NodeJS.CallSite {
  const archivo = marco.getFileName()?.replace(/^file:\/\//, '');
  if (!archivo || !DEL_PAQUETE.test(archivo)) return marco;
  mapa ??= new SourceMap(JSON.parse(readFileSync(`${archivo}.map`, 'utf8')));
  const punto = mapa.findEntry((marco.getLineNumber() ?? 1) - 1, (marco.getColumnNumber() ?? 1) - 1);
  if (!('originalSource' in punto)) return marco;
  const fuente = resolve(dirname(archivo), punto.originalSource);
  const cambios: Record<string, () => unknown> = {
    getFileName: () => fuente,
    getScriptNameOrSourceURL: () => fuente,
    getLineNumber: () => punto.originalLine + 1,
    getColumnNumber: () => punto.originalColumn + 1,
  };
  return new Proxy(marco, {
    get: (uno, clave) => cambios[String(clave)] ?? (Reflect.get(uno, clave) as () => unknown).bind(uno),
  });
}

/**
 * Traduce en el propio proceso de pruebas las trazas que caen en el paquete, leyendo su mapa una sola vez y solo si algo falla. Si
 * no, lo hace el proceso principal de Vitest, que relee el mapa (26 MB) por cada línea y detiene a los demás.
 */
export function traducirTrazasDelPaquete(): void {
  const anterior = Error.prepareStackTrace;
  if (anterior) Error.prepareStackTrace = (error, marcos) => anterior(error, marcos.map(delFuente));
}
