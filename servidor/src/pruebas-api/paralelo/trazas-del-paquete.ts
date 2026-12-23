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
  const donde = `${fuente}:${punto.originalLine + 1}:${punto.originalColumn + 1}`;
  const funcion = marco.getFunctionName();
  const cambios: Record<string, () => unknown> = {
    getFileName: () => fuente,
    getScriptNameOrSourceURL: () => fuente,
    getLineNumber: () => punto.originalLine + 1,
    getColumnNumber: () => punto.originalColumn + 1,
    toString: () => (funcion ? `${funcion} (${donde})` : donde),
  };
  return new Proxy(marco, {
    get(uno, clave) {
      const valor: unknown = cambios[String(clave)] ?? Reflect.get(uno, clave);
      // Los métodos de V8 exigen el objeto original. No todo lo que se pide existe (por ejemplo, `Symbol.toPrimitive`).
      return typeof valor === 'function' ? (valor.bind(uno) as unknown) : valor;
    },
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
