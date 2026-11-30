import type {
  ConteoDeInventario,
  DatosDeConteoDeActivo,
  Inventario,
  LineaDeInventario,
  ResultadoDelConteo,
} from '../../servicios/inventarios.api';

export type VistaDeLineas = 'pendientes' | 'contadas' | 'todas';

export const VISTAS_DE_LINEAS: { valor: VistaDeLineas; texto: string }[] = [
  { valor: 'pendientes', texto: 'Pendientes' },
  { valor: 'contadas', texto: 'Contadas' },
  { valor: 'todas', texto: 'Todas' },
];

const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Lo leído de una etiqueta: el QR trae la URL de la ficha (`/activos-fijos/activos/<id>`); lo demás es un código. */
export interface Lectura {
  activoId?: string;
  codigo: string;
  /** Vino de un QR (la URL o el id), no de un código escrito. */
  porQr: boolean;
}

/** Interpreta lo que leyó la cámara o escribió el operador: la URL del QR y el id son un activo; lo demás, un código. */
export function interpretarLectura(texto: string): Lectura {
  const limpio = texto.trim();
  const rutaDeFicha = limpio.match(new RegExp(`/activos-fijos/activos/(${ID.source})(?:[/?#]|$)`, 'i'));
  const id = rutaDeFicha?.[1] ?? (new RegExp(`^${ID.source}$`, 'i').test(limpio) ? limpio : undefined);
  return id ? { activoId: id.toLowerCase(), codigo: limpio, porQr: true } : { codigo: limpio, porQr: false };
}

const sinAcentos = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** La línea de la lectura: por id si el QR lo trae y, si no, por el código exacto. */
export function lineaDeLaLectura(lineas: LineaDeInventario[], lectura: Lectura): LineaDeInventario | null {
  if (lectura.activoId) return lineas.find((linea) => linea.activoId === lectura.activoId) ?? null;
  const buscado = lectura.codigo.toLowerCase();
  return lineas.find((linea) => linea.codigo.toLowerCase() === buscado) ?? null;
}

const coincide = (linea: LineaDeInventario, texto: string): boolean =>
  [linea.codigo, linea.descripcion].some((parte) => sinAcentos(parte).includes(texto));

const esDeLaVista = (linea: LineaDeInventario, vista: VistaDeLineas): boolean =>
  vista === 'todas' || (vista === 'pendientes') === (linea.resultado === 'pendiente');

/** Las líneas de la vista que coinciden con lo escrito (código o descripción), por código. */
export function filtrarLineas(lineas: LineaDeInventario[], vista: VistaDeLineas, texto: string): LineaDeInventario[] {
  const buscado = sinAcentos(texto.trim());
  return lineas
    .filter((linea) => esDeLaVista(linea, vista) && (!buscado || coincide(linea, buscado)))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
}

/** La línea a la que apunta lo escrito o leído: solo por id de QR o por código exacto; es lo único que se anota sin preguntar. */
export function lineaDeLaEntrada(lineas: LineaDeInventario[], texto: string): LineaDeInventario | null {
  return lineaDeLaLectura(lineas, interpretarLectura(texto));
}

/** La única línea que contiene lo escrito (código o descripción), sin ser el código exacto; con varias no se adivina. Se confirma antes de anotar. */
export function lineaParecida(lineas: LineaDeInventario[], texto: string): LineaDeInventario | null {
  if (lineaDeLaEntrada(lineas, texto)) return null;
  const parecidas = filtrarLineas(lineas, 'todas', texto);
  return parecidas.length === 1 ? (parecidas[0] ?? null) : null;
}

/** Un grupo (más de una unidad) pide cuántas unidades se encontraron. */
export const esGrupo = (linea: Pick<LineaDeInventario, 'cantidadEsperada'>): boolean => linea.cantidadEsperada > 1;

/** Lo que falla de la cantidad encontrada, con cómo corregirlo; `undefined` si está bien. */
export function errorDeCantidadEncontrada(texto: string | number): string | undefined {
  const limpio = String(texto ?? '').trim();
  if (/^\d{1,6}$/.test(limpio) && Number(limpio) >= 1) return undefined;
  return 'Escriba cuántas unidades encontró, un número entero de 1 en adelante. Si no encontró ninguna, use «No lo encontré».';
}

/** Un aviso (no un error) si se encontraron más unidades de las esperadas: sobran y quedan anotadas al cerrar. */
export function avisoDeCantidadDeMas(linea: LineaDeInventario, texto: string | number): string {
  const cantidad = Number(String(texto).trim());
  if (!Number.isFinite(cantidad) || cantidad <= linea.cantidadEsperada) return '';
  return `Son más de las ${linea.cantidadEsperada} esperadas: las ${cantidad - linea.cantidadEsperada} de más quedarán anotadas como sobrante al cerrar.`;
}

/** Lo que dice quien cuenta de la línea elegida. */
export interface ConteoEscrito {
  resultado: 'encontrado' | 'no_encontrado' | 'en_otra_ubicacion';
  cantidad: string | number;
  localidadId: string | null;
  leidoPorQr: boolean;
}

/** Lo que se manda al servidor al contar una línea de la lista (siempre por su id). */
export function datosDeConteo(linea: LineaDeInventario, conteo: ConteoEscrito): DatosDeConteoDeActivo {
  const encontrado = conteo.resultado === 'encontrado';
  return {
    activoId: linea.activoId,
    resultado: conteo.resultado,
    cantidadEncontrada: encontrado && esGrupo(linea) ? Number(String(conteo.cantidad).trim()) : null,
    localidadEncontradaId: conteo.resultado === 'en_otra_ubicacion' ? conteo.localidadId : null,
    leidoPorQr: conteo.leidoPorQr,
  };
}

/** Lo que se manda cuando la lectura no es de ninguna línea: el servidor lo anota como sobrante y avisa de dónde es. */
export function datosDeLecturaSinLinea(lectura: Lectura): DatosDeConteoDeActivo {
  return lectura.activoId
    ? { activoId: lectura.activoId, leidoPorQr: true }
    : { codigo: lectura.codigo.slice(0, 60), leidoPorQr: false };
}

/** El inventario con lo que devolvió el servidor al contar: la línea nueva o el sobrante, y el conteo al día. */
export function conResultadoDelConteo(inventario: Inventario, resultado: ResultadoDelConteo): Inventario {
  if (resultado.tipo === 'sobrante')
    return { ...inventario, sobrantes: [...inventario.sobrantes, resultado.sobrante], conteo: resultado.conteo };
  const lineas = inventario.lineas.map((linea) =>
    linea.activoId === resultado.linea.activoId ? resultado.linea : linea,
  );
  return { ...inventario, lineas, conteo: resultado.conteo };
}

/** Cuánto va contado, de 0 a 100. */
export function porcentajeContado(conteo: ConteoDeInventario): number {
  if (conteo.esperados === 0) return 100;
  return Math.round(((conteo.esperados - conteo.pendientes) / conteo.esperados) * 100);
}

/** «12 de 40 activos contados», para el lector de pantalla y la barra de avance. */
export const textoDeAvance = (conteo: ConteoDeInventario): string =>
  `${conteo.esperados - conteo.pendientes} de ${conteo.esperados} activos contados`;

/** Lo que quedó anotado de una línea, dicho para el aviso de «Anotado». */
export function describirLoAnotado(linea: LineaDeInventario): string {
  const nombre = `${linea.codigo} · ${linea.descripcion}`;
  if (linea.resultado === 'no_encontrado') return `${nombre}: no encontrado.`;
  if (linea.resultado === 'en_otra_ubicacion')
    return `${nombre}: está en otra localidad (${linea.localidadEncontradaNombre ?? 'la indicada'}).`;
  if (linea.cantidadEncontrada === null) return `${nombre}: encontrado.`;
  return `${nombre}: encontradas ${linea.cantidadEncontrada} de ${linea.cantidadEsperada}.`;
}
