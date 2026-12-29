/**
 * Reparte una fila de la tabla de coordenadas en nombre, X e Y, venga de una hoja (tabulador), de un CSV de la estación
 * total (coma o punto y coma) o escrita con espacios. Sin Vue.
 */

export interface Columnas {
  nombre: string;
  x: string;
  y: string;
}

/** Posiciones que dice el encabezado; -1 si no las dice. */
export interface Encabezado {
  x: number;
  y: number;
  nombre: number;
}

/** Desde aquí una cifra solo puede ser una coordenada (no una altura, un azimut ni una distancia). */
const TAMANO_DE_COORDENADA = 100_000;
const MILLON = 1_000_000;
const DECIMAL_SIMPLE = /^-?\d+(\.\d+)?$/;
const MILES = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;

const esGrande = (celda: string) => DECIMAL_SIMPLE.test(celda) && Math.abs(Number(celda)) >= 1000;

/**
 * La coma separa columnas si hay dos celdas que parecen coordenadas o, sin espacios (coordenadas locales), tres celdas
 * que no sean una sola cifra con miles. «498567,4 1618268,7» sigue siendo coma decimal.
 */
function separadaPorComas(linea: string): boolean {
  const celdas = linea.split(',').map((celda) => celda.trim());
  if (celdas.filter(esGrande).length >= 2) return true;
  if (/\s/.test(linea) || MILES.test(linea) || celdas.length < 3) return false;
  return celdas.slice(1, 3).every((celda) => DECIMAL_SIMPLE.test(celda));
}

function celdasDe(linea: string): string[] | null {
  const separador = /[\t;]/.test(linea) ? /[\t;]/ : separadaPorComas(linea) ? ',' : null;
  if (!separador) return null;
  const celdas = linea.split(separador).map((celda) => celda.trim());
  while (celdas.at(-1) === '') celdas.pop();
  return celdas;
}

const normal = (titulo: string) =>
  titulo
    .normalize('NFD')
    .toLowerCase()
    .replace(/\(.*?\)|[\u0300-\u036f.]/g, '')
    .trim();

/** Lee de la primera línea qué columna es la X (o Este), cuál la Y (o Norte) y cuál nombra el punto. */
export function encabezadoDe(linea: string): Encabezado {
  const titulos = linea.split(/[\t;]/.test(linea) ? /[\t;]/ : ',').map(normal);
  const buscar = (patron: RegExp) => titulos.findIndex((titulo) => patron.test(titulo));
  return {
    x: buscar(/^(coord(enada)? )?(x|e|este|easting)$/),
    y: buscar(/^(coord(enada)? )?(y|n|norte|northing)$/),
    nombre: buscar(/^(po|p|pto|punto|nombre|mojon|vertice)$/),
  };
}

/** «498567,4,1618268,7»: la coma decimal quedó partida y tomar los enteros perdería los decimales. */
const comaPartida = (celdas: string[], elegidas: number[]) =>
  elegidas.every((i) => /^-?\d+$/.test(celdas[i] ?? '') && /^\d{1,2}$/.test(celdas[i + 1] ?? ''));

/** Las dos únicas cifras de tamaño de coordenada: la de millones es la Y (norte), la otra la X. */
function parPorTamano(celdas: string[], leer: (celda: string) => number | null): [number, number] | null {
  const valores = celdas.map((celda) => Math.abs(leer(celda) ?? 0));
  const grandes = valores.flatMap((valor, i) => (valor >= TAMANO_DE_COORDENADA ? [i] : []));
  const [a, b] = grandes;
  if (grandes.length !== 2 || a === undefined || b === undefined) return null;
  if (valores[a]! >= MILLON === valores[b]! >= MILLON || comaPartida(celdas, grandes)) return null;
  return valores[a]! < MILLON ? [a, b] : [b, a];
}

function elegir(celdas: string[], { x, y, nombre }: Encabezado): Columnas {
  const columna = nombre >= 0 ? nombre : [x, y].includes(0) ? -1 : 0;
  return { nombre: celdas[columna] ?? '', x: celdas[x] ?? '', y: celdas[y] ?? '' };
}

/** Sin encabezado: dos celdas son X e Y; tres, nombre, X, Y, salvo que la primera ya sea una coordenada. */
function porPosicion(celdas: string[], leer: (celda: string) => number | null): Columnas | null {
  if (celdas.length === 2) return elegir(celdas, { x: 0, y: 1, nombre: -1 });
  const sinNombre = Math.abs(leer(celdas[0] ?? '') ?? 0) >= TAMANO_DE_COORDENADA;
  if (celdas.length === 3 && !sinNombre) return elegir(celdas, { x: 1, y: 2, nombre: 0 });
  const par = parPorTamano(celdas, leer);
  return par && elegir(celdas, { x: par[0], y: par[1], nombre: -1 });
}

function porColumnas(
  celdas: string[],
  encabezado: Encabezado | null,
  leer: (celda: string) => number | null,
): Columnas | null {
  const titulada = encabezado && encabezado.x >= 0 && encabezado.y >= 0;
  return titulada ? elegir(celdas, encabezado) : porPosicion(celdas, leer);
}

/** Separada por espacios, X e Y son las dos últimas. `null` si hay varias columnas y no se sabe cuáles son. */
export function columnasDe(
  linea: string,
  encabezado: Encabezado | null,
  leer: (celda: string) => number | null,
): Columnas | null {
  const celdas = celdasDe(linea);
  if (celdas) return porColumnas(celdas, encabezado, leer);
  const partes = linea.split(/,?\s+/);
  const [x = '', y = ''] = partes.slice(-2);
  return { nombre: partes.slice(0, -2).join(' '), x, y };
}
