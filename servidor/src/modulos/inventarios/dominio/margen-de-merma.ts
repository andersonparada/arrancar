import { aDiezmilesimas } from './decimales.js';
import { MargenDeMermaInvalido } from './errores-de-merma.js';
import { textoOpcional } from './plan-de-documento.js';

export const RESPALDOS_DE_MARGEN = ['dictamen', 'control'] as const;
export type RespaldoDeMargen = (typeof RESPALDOS_DE_MARGEN)[number];

export const TIPOS_DE_EMISOR = ['profesional_independiente', 'institucion'] as const;
export type TipoDeEmisor = (typeof TIPOS_DE_EMISOR)[number];

export const MAXIMO_DE_ARTICULOS_DEL_MARGEN = 100;

/** Los datos del dictamen: van todos nulos en un porcentaje de control. */
export interface DatosDelDictamen {
  emisor: string | null;
  tipoDeEmisor: TipoDeEmisor | null;
  profesion: string | null;
  colegiado: string | null;
  /** «El experto no es empleado ni socio». */
  esIndependiente: boolean;
  fechaDelDictamen: string | null;
  archivoId: string | null;
}

export interface ArticuloDelMargen {
  articuloId: string;
  /** Nula: todas las bodegas. */
  bodegaId: string | null;
  /** Texto con hasta 3 decimales, siempre sobre lo vendido. */
  porcentaje: string;
  /** Cómo se convirtió, si el experto usó otra base. */
  conversion: string | null;
}

export interface DatosDeMargen extends DatosDelDictamen {
  respaldo: RespaldoDeMargen;
  valeDesde: string;
  /** Nula solo si el dictamen no trae fecha de fin: la pone la empresa, un año por omisión. */
  valeHasta: string | null;
  finPuestoPorLaEmpresa: boolean;
  condiciones: string | null;
  articulos: ArticuloDelMargen[];
}

export type MargenRevisado = Omit<DatosDeMargen, 'valeHasta'> & { valeHasta: string };

const SIN_DICTAMEN: DatosDelDictamen = {
  emisor: null,
  tipoDeEmisor: null,
  profesion: null,
  colegiado: null,
  esIndependiente: false,
  fechaDelDictamen: null,
  archivoId: null,
};

const rechazar = (mensaje: string): never => {
  throw new MargenDeMermaInvalido(mensaje);
};

function dictamenRevisado(datos: DatosDeMargen): DatosDelDictamen {
  if (datos.respaldo === 'control') return SIN_DICTAMEN;
  const emisor = textoOpcional(datos.emisor, 'Emisor', 150);
  const { tipoDeEmisor, fechaDelDictamen, archivoId, esIndependiente } = datos;
  if (!emisor || !tipoDeEmisor) rechazar('Escriba quién emite el dictamen.');
  if (!fechaDelDictamen || !archivoId) rechazar('El dictamen lleva su fecha y su archivo PDF.');
  if (tipoDeEmisor === 'profesional_independiente' && !esIndependiente) {
    rechazar('El dictamen es de un experto independiente: confirme que no es empleado ni socio.');
  }
  return {
    emisor,
    tipoDeEmisor,
    profesion: textoOpcional(datos.profesion, 'Profesión', 100),
    colegiado: textoOpcional(datos.colegiado, 'Colegiado', 30),
    esIndependiente,
    fechaDelDictamen,
    archivoId,
  };
}

/** Un año después de `desde`, menos un día. */
export function unAnioDespues(desde: string): string {
  const fecha = new Date(`${desde}T00:00:00Z`);
  fecha.setUTCFullYear(fecha.getUTCFullYear() + 1);
  fecha.setUTCDate(fecha.getUTCDate() - 1);
  return fecha.toISOString().slice(0, 10);
}

function vigencia(datos: DatosDeMargen): { valeHasta: string; finPuestoPorLaEmpresa: boolean } {
  const finPuestoPorLaEmpresa = datos.finPuestoPorLaEmpresa || datos.valeHasta === null;
  const valeHasta = datos.valeHasta ?? unAnioDespues(datos.valeDesde);
  if (valeHasta < datos.valeDesde) rechazar('La fecha final no puede ser anterior a la inicial.');
  return { valeHasta, finPuestoPorLaEmpresa };
}

function articuloRevisado(articulo: ArticuloDelMargen): ArticuloDelMargen {
  const porcentaje = aDiezmilesimas(articulo.porcentaje);
  if (porcentaje <= 0n || porcentaje > 1_000_000n) rechazar('El porcentaje es mayor que 0 y hasta 100.');
  if (porcentaje % 10n !== 0n) rechazar('El porcentaje lleva hasta 3 decimales.');
  return { ...articulo, conversion: textoOpcional(articulo.conversion, 'Conversión', 300) };
}

/** Dos renglones chocan si son del mismo artículo y alguno vale para todas las bodegas o son la misma. */
export const chocan = (
  uno: Pick<ArticuloDelMargen, 'articuloId' | 'bodegaId'>,
  otro: Pick<ArticuloDelMargen, 'articuloId' | 'bodegaId'>,
): boolean =>
  uno.articuloId === otro.articuloId &&
  (uno.bodegaId === null || otro.bodegaId === null || uno.bodegaId === otro.bodegaId);

function articulosRevisados(articulos: readonly ArticuloDelMargen[]): ArticuloDelMargen[] {
  if (articulos.length === 0) rechazar('Agregue al menos un artículo con su porcentaje.');
  if (articulos.length > MAXIMO_DE_ARTICULOS_DEL_MARGEN) {
    rechazar(`Un dictamen lleva hasta ${MAXIMO_DE_ARTICULOS_DEL_MARGEN} artículos.`);
  }
  if (articulos.some((uno, i) => articulos.some((otro, j) => i < j && chocan(uno, otro)))) {
    rechazar('No repita un artículo en la misma bodega.');
  }
  return articulos.map(articuloRevisado);
}

/**
 * Revisa un dictamen o un porcentaje de control (INV-MERMA §2).
 * @throws MargenDeMermaInvalido
 */
export function revisarMargen(datos: DatosDeMargen): MargenRevisado {
  return {
    respaldo: datos.respaldo,
    ...dictamenRevisado(datos),
    valeDesde: datos.valeDesde,
    ...vigencia(datos),
    condiciones: textoOpcional(datos.condiciones, 'Condiciones', 500),
    articulos: articulosRevisados(datos.articulos),
  };
}

/** De fábrica; cada empresa lo cambia en `inventarios.mermas.porcentaje_que_avisa`. */
export const PORCENTAJE_DE_MERMA_QUE_AVISA = 10;

export const AVISO_DE_DICTAMEN_POSTERIOR =
  'El dictamen tiene fecha posterior al día desde el que vale. Confirme con su contador que respalda también esos días.';

/**
 * Lo que se pide confirmar de un porcentaje que pasa del umbral. Con umbral 0 se pide siempre y no se nombra; uno de
 * control no tiene dictamen que mirar.
 */
export function avisoDePorcentaje(umbral: number, respaldo: RespaldoDeMargen): string {
  const confirme =
    respaldo === 'dictamen'
      ? 'Confirme que el dictamen dice ese porcentaje y sobre qué base'
      : 'Confirme ese porcentaje y sobre qué base lo calculó';
  return umbral === 0 ? `${confirme}.` : `Más de ${umbral} % de lo vendido no es común. ${confirme}.`;
}

/** Lo que conviene revisar en un porcentaje sin impedir registrarlo. Con el umbral nulo no se avisa del porcentaje. */
export function avisosDelMargen(margen: MargenRevisado, umbral: number | null): string[] {
  const { articulos, fechaDelDictamen, valeDesde, respaldo } = margen;
  const alto = umbral !== null && articulos.some((uno) => Number(uno.porcentaje) > umbral);
  const posterior = fechaDelDictamen !== null && fechaDelDictamen > valeDesde;
  return [...(alto ? [avisoDePorcentaje(umbral, respaldo)] : []), ...(posterior ? [AVISO_DE_DICTAMEN_POSTERIOR] : [])];
}
