/** De lo que llegó a lo que se guarda: forma limpia, área, perímetro, margen y precisiones. */
import { textoOpcional } from '../reglas-de-parcela.js';
import type { DatosDeDibujo, EsquinaGuardada, MetodoDeDibujo } from './dibujo.js';
import { DibujoInvalido } from './errores-de-dibujo.js';
import { formaDelPlano } from './forma-del-plano.js';
import { aGeoJson, limpiarFigura, type AnilloLimpio, type FiguraLimpia } from './geometria.js';
import { margenDeEsquinas, margenDeRecorrido, medidas } from './medidas.js';
import { indicesSimplificados } from './simplificacion.js';

/** Lo que el teléfono sabe de cada esquina; nunca las lecturas crudas ni su hora. */
export interface EsquinaDibujada {
  nombre: string | null;
  precisionM: number;
  lecturas: number;
  corte: boolean;
}

/** Una esquina con peor precisión suele ser ubicación por Wi-Fi. */
export const PRECISION_MAXIMA_DE_ESQUINA_M = 30;
/** Ninguna parcela llega a tanto: un contorno así es un error o un abuso, y calcularlo ocupa al servidor. */
export const MAXIMO_DE_PERIMETRO_M = 200_000;
const TOLERANCIA_DEL_RECORRIDO_M = 1;
const MAXIMO_DE_GEOMETRIA_BYTES = 262_144;

const CAMINADOS: readonly MetodoDeDibujo[] = ['esquinas', 'recorrido', 'mixto'];

/** Los dibujos que salen de un archivo dicen cuál; hasta PA-6l solo se lee KML. */
function exigirArchivo({ metodo, formatoDeArchivo, nombreDeArchivo, huellaDeArchivo }: DatosDeDibujo): void {
  const deArchivo = metodo === 'archivo';
  if (deArchivo ? formatoDeArchivo !== 'kml' : formatoDeArchivo !== null) {
    throw new DibujoInvalido('El formato de archivo solo va en un dibujo que salió de un archivo, y debe ser KML.');
  }
  if ([nombreDeArchivo, huellaDeArchivo].some((dato) => (dato !== null) !== deArchivo)) {
    throw new DibujoInvalido('El nombre y la huella del archivo van juntos, y solo en un dibujo de archivo.');
  }
}

/** Solo una tabla viene en metros; lo caminado y el KML son de longitud y latitud. */
function exigirSistema({ metodo, sistemaDeOrigen }: DatosDeDibujo): void {
  if ((metodo === 'tabla') === (sistemaDeOrigen === 'wgs84')) {
    throw new DibujoInvalido('El sistema de coordenadas no corresponde a la forma en que se hizo el dibujo.');
  }
}

function exigirCoherencia(datos: DatosDeDibujo): void {
  exigirArchivo(datos);
  exigirSistema(datos);
  const [parte, ...otras] = datos.geometria;
  if (CAMINADOS.includes(datos.metodo) && (otras.length > 0 || parte?.length !== 1)) {
    throw new DibujoInvalido('Una caminata es un solo contorno.');
  }
}

/** Las precisiones de una caminata: por esquina, o las que informó el recorrido. */
function precisiones(datos: DatosDeDibujo): { tipica: number; peor: number } | null {
  if (!CAMINADOS.includes(datos.metodo)) return null;
  if (datos.metodo === 'esquinas') return precisionesDeEsquinas(datos);
  const { precision } = datos;
  if (!precision || precision.peorM < precision.tipicaM) throw new DibujoInvalido('Falta la precisión del recorrido.');
  if (precision.peorM > PRECISION_MAXIMA_DE_ESQUINA_M) {
    throw new DibujoInvalido(`Hay puntos con más de ${PRECISION_MAXIMA_DE_ESQUINA_M} m: camine otra vez el terreno.`);
  }
  return { tipica: precision.tipicaM, peor: precision.peorM };
}

function precisionesDeEsquinas(datos: DatosDeDibujo): { tipica: number; peor: number } {
  const lista = (datos.esquinas ?? []).map(({ precisionM }) => precisionM).sort((a, b) => a - b);
  if (lista.length === 0) throw new DibujoInvalido('Faltan los datos de las esquinas.');
  const peor = lista.at(-1) as number;
  if (peor > PRECISION_MAXIMA_DE_ESQUINA_M) {
    throw new DibujoInvalido(`Hay una esquina con más de ${PRECISION_MAXIMA_DE_ESQUINA_M} m: márquela otra vez.`);
  }
  return { tipica: lista[Math.floor(lista.length / 2)] as number, peor };
}

/** Un recorrido trae miles de puntos casi en línea: se guardan los que cambian la forma más de 1 m. */
function simplificada(figura: FiguraLimpia): FiguraLimpia {
  const [anillo] = figura.partes[0] as [AnilloLimpio];
  const indices = indicesSimplificados(anillo.plano, TOLERANCIA_DEL_RECORRIDO_M);
  const elegir = <T>(lista: T[]): T[] => indices.map((i) => lista[i] as T);
  const corto = { posiciones: elegir(anillo.posiciones), plano: elegir(anillo.plano), indices: elegir(anillo.indices) };
  return { ...figura, partes: [[corto]], vertices: indices.length };
}

/** El anillo puede venir cerrado (la última posición repite la primera): por eso se admite una de más. */
function exigirUnaPorEsquina(datos: DatosDeDibujo, esquinas: EsquinaDibujada[]): void {
  const recibidos = datos.geometria[0]?.[0]?.length ?? 0;
  if (esquinas.length !== recibidos && esquinas.length !== recibidos - 1) {
    throw new DibujoInvalido('Las esquinas no corresponden con la forma.');
  }
}

/** Las esquinas en el mismo orden que quedaron los vértices guardados. */
function esquinasGuardadas(datos: DatosDeDibujo, figura: FiguraLimpia): EsquinaGuardada[] | null {
  const originales = datos.metodo === 'esquinas' ? datos.esquinas : null;
  if (!originales) return null;
  exigirUnaPorEsquina(datos, originales);
  const indices = figura.partes[0]?.[0]?.indices ?? [];
  return indices.map((indice, i) => {
    const { nombre, precisionM, lecturas, corte } = originales[indice % originales.length] as EsquinaDibujada;
    return { orden: i + 1, nombre: textoOpcional(nombre, 'Nombre de esquina', 40), precisionM, lecturas, corte };
  });
}

function margen(datos: DatosDeDibujo, figura: FiguraLimpia, esquinas: EsquinaGuardada[] | null): string | null {
  const precision = precisiones(datos);
  const plano = figura.partes[0]?.[0]?.plano;
  if (!precision || !plano) return null;
  const metros = esquinas
    ? margenDeEsquinas(
        plano,
        esquinas.map(({ precisionM }) => precisionM),
      )
    : margenDeRecorrido(plano, precision.tipica);
  return metros.toFixed(2);
}

/** Se revisa antes de simplificar, medir y comparar, que es lo que cuesta. */
export function exigirTamanoPosible(figura: FiguraLimpia): void {
  if (medidas(figura).perimetroM <= MAXIMO_DE_PERIMETRO_M) return;
  const kilometros = MAXIMO_DE_PERIMETRO_M / 1000;
  throw new DibujoInvalido(`El contorno mide más de ${kilometros} km: revise los puntos o dibuje por partes.`);
}

export function medirDibujo(datos: DatosDeDibujo) {
  exigirCoherencia(datos);
  const precision = precisiones(datos);
  const limpia = limpiarFigura(datos.geometria);
  exigirTamanoPosible(limpia);
  const figura = datos.metodo === 'recorrido' || datos.metodo === 'mixto' ? simplificada(limpia) : limpia;
  const geometria = aGeoJson(figura);
  if (JSON.stringify(geometria).length > MAXIMO_DE_GEOMETRIA_BYTES)
    throw new DibujoInvalido('El dibujo pesa demasiado.');
  const { areaM2, perimetroM } = medidas(figura);
  const esquinas = esquinasGuardadas(datos, figura);
  return {
    geometria,
    geometriaDelPlano: formaDelPlano(geometria),
    esquinas,
    vertices: figura.vertices,
    areaCalculadaM2: areaM2.toFixed(2),
    perimetroM: perimetroM.toFixed(2),
    margenM2: margen(datos, figura, esquinas),
    precisionTipicaM: precision ? precision.tipica.toFixed(1) : null,
    precisionPeorM: precision ? precision.peor.toFixed(1) : null,
    errorDeCierreM: datos.errorDeCierreM === null ? null : datos.errorDeCierreM.toFixed(1),
  };
}
