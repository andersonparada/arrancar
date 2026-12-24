import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { Conteo, DatosDeLectura, LineaDeConteo, ResultadoDeConteoDeArticulo } from '../../servicios/conteos.api';

export type VistaDeLineas = 'pendientes' | 'contadas' | 'todas';

export const VISTAS_DE_LINEAS: { valor: VistaDeLineas; texto: string }[] = [
  { valor: 'pendientes', texto: 'Pendientes' },
  { valor: 'contadas', texto: 'Contadas' },
  { valor: 'todas', texto: 'Todas' },
];

/** Un artículo con lote es una línea por lote: la llave de la línea es el artículo y su lote. */
export const claveDeLinea = (linea: Pick<LineaDeConteo, 'articuloId' | 'loteId'>): string =>
  `${linea.articuloId}|${linea.loteId ?? ''}`;

const sinAcentos = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Las líneas cuyo código de artículo o de barras es exactamente el leído (varias si el artículo se lleva por lotes). */
export function lineasDelCodigo(lineas: LineaDeConteo[], codigo: string): LineaDeConteo[] {
  const buscado = codigo.trim().toLowerCase();
  if (!buscado) return [];
  return lineas.filter(
    (linea) =>
      linea.articuloCodigo.toLowerCase() === buscado || (linea.articuloCodigoDeBarras ?? '').toLowerCase() === buscado,
  );
}

const coincide = (linea: LineaDeConteo, texto: string): boolean =>
  [linea.articuloCodigo, linea.articuloNombre, linea.loteCodigo ?? ''].some((parte) =>
    sinAcentos(parte).includes(texto),
  );

const esDeLaVista = (linea: LineaDeConteo, vista: VistaDeLineas): boolean =>
  vista === 'todas' || (vista === 'pendientes') === (linea.contado === null);

/** Las líneas de la vista elegida que coinciden con lo escrito (código, nombre o lote), por nombre y lote. */
export function filtrarLineas(lineas: LineaDeConteo[], vista: VistaDeLineas, texto: string): LineaDeConteo[] {
  const buscado = sinAcentos(texto.trim());
  return lineas
    .filter((linea) => esDeLaVista(linea, vista) && (!buscado || coincide(linea, buscado)))
    .sort(
      (a, b) =>
        a.articuloNombre.localeCompare(b.articuloNombre, 'es') ||
        (a.loteCodigo ?? '').localeCompare(b.loteCodigo ?? ''),
    );
}

/**
 * Las líneas a las que apunta lo que escribió el operador al pulsar Enter: las del código exacto o, si no hay, la única
 * línea que coincide con lo escrito (nombre, código parcial o lote). Con varias coincidencias no se adivina.
 */
export function lineasDeLaEntrada(lineas: LineaDeConteo[], texto: string): LineaDeConteo[] {
  const exactas = lineasDelCodigo(lineas, texto);
  if (exactas.length) return exactas;
  const parecidas = filtrarLineas(lineas, 'todas', texto);
  return parecidas.length === 1 ? parecidas : [];
}

/** El texto de la cantidad sin las comas de miles; una coma mal puesta se queda y la rechaza la revisión. */
const limpiar = (valor: string | number | null | undefined): string => sinMiles(String(valor ?? '').trim());

/** Lo que se escribe como cantidad contada: cero o más, con hasta 4 decimales. */
export const esCantidadContada = (valor: string | number | null | undefined): boolean =>
  /^\d+(\.\d{1,4})?$/.test(limpiar(valor));

/** Qué corregir en la cantidad escrita; vacío si está bien. */
export function errorDeLaCantidad(valor: string | number | null | undefined): string {
  const texto = limpiar(valor);
  if (!texto) return 'Escriba cuántas unidades hay. Si no hay ninguna, escriba 0.';
  if (!esCantidadContada(texto)) return 'Escriba la cantidad con números, sin signo y con hasta 4 decimales.';
  return '';
}

/**
 * Aviso (no bloqueo) cuando la cantidad se parece a un código: igual al código que se leyó o escribió, o un entero de
 * 8 dígitos o más. Quien cuenta puede confirmarla, porque puede ser real (código interno «12», gramos o mililitros).
 */
export function advertenciaDeLaCantidad(valor: string | number | null | undefined, codigoLeido = ''): string {
  const texto = limpiar(valor);
  const parece = texto !== '' && (texto === codigoLeido.trim() || /^\d{8,}$/.test(texto));
  return parece
    ? `${texto} se parece a un código. Si de verdad hay ${texto} unidades, presione Anotar otra vez; si no, corríjala.`
    : '';
}

/** Lo que se envía al contar: la línea elegida, o el código leído si el artículo no estaba en la lista. */
export function armarLectura(
  datos: { linea: LineaDeConteo | null; codigo: string },
  cantidad: string | number,
): DatosDeLectura {
  const { linea, codigo } = datos;
  return {
    articuloId: linea?.articuloId ?? null,
    codigo: linea ? null : codigo.trim(),
    loteId: linea?.loteId ?? null,
    contado: limpiar(cantidad),
    observacion: null,
  };
}

/** El conteo con la línea que devolvió el servidor (nueva o repetida) y su resumen. */
export function conLineaContada(conteo: Conteo, resultado: ResultadoDeConteoDeArticulo): Conteo {
  const clave = claveDeLinea(resultado.linea);
  const existe = conteo.lineas.some((linea) => claveDeLinea(linea) === clave);
  const lineas = existe
    ? conteo.lineas.map((linea) => (claveDeLinea(linea) === clave ? resultado.linea : linea))
    : [...conteo.lineas, resultado.linea];
  return { ...conteo, lineas, resumen: resultado.resumen };
}

/** «12 de 40 contadas»: lo que el operador ve para saber cuánto le falta. */
export const textoDeAvance = (conteo: Pick<Conteo, 'resumen'>): string => {
  const { contados, esperados } = conteo.resumen;
  return `${contados} de ${esperados} contadas`;
};

/** El porcentaje contado (0 a 100) para la barra de avance; sin artículos esperados es 0. */
export function porcentajeContado(resumen: Conteo['resumen']): number {
  if (resumen.esperados <= 0) return 0;
  return Math.min(100, Math.round((resumen.contados / resumen.esperados) * 100));
}

const esCero = (cantidad: string): boolean => !/[1-9]/.test(cantidad);

/** Cuántas líneas contadas sobran, faltan o cuadran: el resumen de la ventana de cierre. */
export function resumenDeDiferencias(lineas: LineaDeConteo[]) {
  const contadas = lineas.filter((linea) => linea.diferencia !== null);
  const conDiferencia = contadas.filter((linea) => !esCero(linea.diferencia!));
  const faltantes = conDiferencia.filter((linea) => linea.diferencia!.startsWith('-'));
  return {
    faltantes: faltantes.length,
    sobrantes: conDiferencia.length - faltantes.length,
    iguales: contadas.length - conDiferencia.length,
  };
}
