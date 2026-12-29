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
  /** Cuántas columnas titula. */
  columnas: number;
}

/** Lo que se sabe de la tabla entera al leer una de sus filas. */
export interface Tabla {
  encabezado: Encabezado | null;
  /** Alguna cifra lleva punto decimal: ninguna coma es decimal. */
  conPunto: boolean;
}

type Lector = (celda: string) => number | null;

/** Desde aquí una cifra solo puede ser una coordenada (no una altura, un azimut ni una distancia). */
const TAMANO_DE_COORDENADA = 100_000;
const MILLON = 1_000_000;
const DECIMAL_SIMPLE = /^-?\d+(\.\d+)?$/;
const MILES = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;
/** Con cuatro cifras o más antes de la coma no son miles: es un decimal. */
const DECIMAL_CON_COMA = /^-?\d{4,},\d+$/;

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

const tamanoDe = (celda: string | undefined, leer: Lector) => Math.abs(leer(celda ?? '') ?? 0);

/** Las columnas de la fila cuyo tamaño solo puede ser de coordenada. */
const coordenadasDe = (celdas: string[], leer: Lector) =>
  celdas.flatMap((celda, i) => (tamanoDe(celda, leer) >= TAMANO_DE_COORDENADA ? [i] : []));

/** «1, 498560,474, 1618268,725»: la coma con espacio separa columnas y la pegada es el decimal. */
function separadaPorComaYEspacio(linea: string, leer: Lector): string[] | null {
  const celdas = linea
    .replace(/,$/, '')
    .split(/,\s+/)
    .map((celda) => celda.trim());
  const conDecimales = celdas.some((celda) => DECIMAL_CON_COMA.test(celda));
  return conDecimales && coordenadasDe(celdas, leer).length >= 2 ? celdas : null;
}

interface Celdas {
  celdas: string[];
  /** Solo si separa la coma: cada celda con sus espacios, para saber si la coma iba pegada. */
  crudas?: string[];
}

/** La línea llega sin recortar: un tabulador al principio es una columna vacía. */
function celdasDe(linea: string, leer: Lector): Celdas | null {
  const limpia = linea.trim();
  const deHoja = /[\t;]/.test(limpia);
  const pegadas = deHoja ? null : separadaPorComaYEspacio(limpia, leer);
  if (pegadas) return { celdas: pegadas };
  if (!deHoja && !separadaPorComas(limpia)) return null;
  const crudas = deHoja ? linea.split(/[\t;]/) : limpia.split(',');
  const celdas = crudas.map((celda) => celda.trim());
  while (celdas.at(-1) === '') celdas.pop();
  return deHoja ? { celdas } : { celdas, crudas };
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
    columnas: titulos.length,
    x: buscar(/^(coord(enada)? )?(x|e|este|easting)$/),
    y: buscar(/^(coord(enada)? )?(y|n|norte|northing)$/),
    nombre: buscar(/^(po|p|pto|punto|nombre|mojon|vertice)$/),
  };
}

const titulada = (encabezado: Encabezado | null): encabezado is Encabezado =>
  !!encabezado && encabezado.x >= 0 && encabezado.y >= 0;

/**
 * «498560,474,1618268,725»: la coma decimal quedó partida y tomar los enteros perdería los decimales. Delata un resto
 * pegado a cualquiera de las dos coordenadas que no puede ser la otra; si el encabezado ya titula esa columna, o la
 * tabla escribe punto decimal, es una columna más (la altura).
 */
function comaPartida({ celdas, crudas }: Celdas, { encabezado, conPunto }: Tabla, leer: Lector): boolean {
  if (!crudas || conPunto || (titulada(encabezado) && celdas.length <= encabezado.columnas)) return false;
  const coordenadas = coordenadasDe(celdas, leer);
  const esResto = (i: number) =>
    /^\d+$/.test((crudas[i] ?? '').trimEnd()) && tamanoDe(crudas[i], leer) < TAMANO_DE_COORDENADA;
  return coordenadas.length >= 2 && coordenadas.some((i) => /^-?\d+$/.test(celdas[i]!) && esResto(i + 1));
}

/** Las dos únicas cifras de tamaño de coordenada: la de millones es la Y (norte), la otra la X. */
function parPorTamano(celdas: string[], leer: Lector): [number, number] | null {
  const grandes = coordenadasDe(celdas, leer);
  const [a, b] = grandes;
  if (grandes.length !== 2 || a === undefined || b === undefined) return null;
  const millones = (i: number) => tamanoDe(celdas[i], leer) >= MILLON;
  if (millones(a) === millones(b)) return null;
  return millones(b) ? [a, b] : [b, a];
}

function elegir(celdas: string[], { x, y, nombre }: Omit<Encabezado, 'columnas'>): Columnas {
  const columna = nombre >= 0 ? nombre : [x, y].includes(0) ? -1 : 0;
  return { nombre: celdas[columna] ?? '', x: celdas[x] ?? '', y: celdas[y] ?? '' };
}

/** Sin encabezado: dos celdas son X e Y; tres, nombre, X, Y, salvo que la primera ya sea una coordenada. */
function porPosicion(celdas: string[], leer: Lector): Columnas | null {
  if (celdas.length === 2) return elegir(celdas, { x: 0, y: 1, nombre: -1 });
  const sinNombre = tamanoDe(celdas[0], leer) >= TAMANO_DE_COORDENADA;
  if (celdas.length === 3 && !sinNombre) return elegir(celdas, { x: 1, y: 2, nombre: 0 });
  const par = parPorTamano(celdas, leer);
  return par && elegir(celdas, { x: par[0], y: par[1], nombre: -1 });
}

/** «3 500200»: el número del punto y una sola coordenada; sin esto el número se leería como la X. */
function sinLaY(columnas: Columnas, leer: Lector): Columnas {
  const { nombre, x, y } = columnas;
  const esPunto = !nombre && /^\d{1,3}$/.test(x) && tamanoDe(y, leer) >= TAMANO_DE_COORDENADA;
  return esPunto ? { nombre: x, x: y, y: '' } : columnas;
}

/** Separada por espacios, X e Y son las dos últimas. `null` si hay varias columnas y no se sabe cuáles son. */
export function columnasDe(linea: string, tabla: Tabla, leer: Lector): Columnas | null {
  const columnas = repartir(linea, tabla, leer);
  return columnas && sinLaY(columnas, leer);
}

function repartir(linea: string, tabla: Tabla, leer: Lector): Columnas | null {
  const separadas = celdasDe(linea, leer);
  if (!separadas) {
    const partes = linea.trim().split(/,?\s+/);
    const [x = '', y = ''] = partes.slice(-2);
    return { nombre: partes.slice(0, -2).join(' '), x, y };
  }
  if (comaPartida(separadas, tabla, leer)) return null;
  const { encabezado } = tabla;
  return titulada(encabezado) ? elegir(separadas.celdas, encabezado) : porPosicion(separadas.celdas, leer);
}
