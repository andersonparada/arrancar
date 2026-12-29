import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeAplicacion, UnidadDeDosisDeAplicacion, ViaDeAplicacion } from '../../servicios/aplicaciones.api';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import {
  descargaParaEnviar,
  descargaVacia,
  erroresDeDescarga,
  type EdicionDeDescarga,
} from '../descarga/edicion-de-descarga';

export const OPCIONES_DE_VIA: Record<ViaDeAplicacion, string> = {
  subcutanea: 'Subcutánea',
  intramuscular: 'Intramuscular',
  oral: 'Oral',
  topica: 'Tópica',
  intramamaria: 'Intramamaria',
  otra: 'Otra',
};

export const MAXIMO_DE_DIAS_DE_RETIRO = 365;

/** Lo que se escribe para aplicar un producto: sirve para un animal (ventana) y para toda una manga. */
export interface EdicionDeAplicacion {
  abierta: boolean;
  productoId: string | null;
  fecha: string;
  dosis: string;
  unidadDeDosis: UnidadDeDosisDeAplicacion | null;
  via: ViaDeAplicacion | null;
  motivo: string;
  aplicadoPor: string;
  /** Vacío: se usan los días del producto. Con un número manda lo que dice la etiqueta del frasco. */
  diasDeRetiroDeLeche: string;
  diasDeRetiroDeCarne: string;
  /** Solo al aplicar a un lote de aves; se escribe siempre, nunca se propone. */
  diasDeRetiroDeHuevos: string;
  /** Lo que se descuenta de Inventarios por animal; solo cuenta si el producto está ligado a un artículo. */
  descarga: EdicionDeDescarga;
}

export const aplicacionNueva = (aplicadoPor = '', hoy: string = hoyEnIso()): EdicionDeAplicacion => ({
  abierta: false,
  productoId: null,
  fecha: hoy,
  dosis: '',
  unidadDeDosis: null,
  via: null,
  motivo: '',
  aplicadoPor,
  diasDeRetiroDeLeche: '',
  diasDeRetiroDeCarne: '',
  diasDeRetiroDeHuevos: '',
  descarga: descargaVacia(),
});

/** Un producto ligado a un artículo conserva la bodega y pide la cantidad de nuevo; uno sin artículo no descuenta. */
const descargaDelProducto = (edicion: EdicionDeAplicacion, producto: ProductoParaAplicar | undefined) =>
  producto?.articuloId ? { ...descargaVacia(), bodegaId: edicion.descarga.bodegaId } : descargaVacia();

/** Al elegir el producto se propone su dosis y su unidad (el operador las puede cambiar). */
export function conProducto(
  edicion: EdicionDeAplicacion,
  producto: ProductoParaAplicar | undefined,
): EdicionDeAplicacion {
  return {
    ...edicion,
    productoId: producto?.id ?? null,
    dosis: producto?.dosisSugerida ? String(Number(producto.dosisSugerida)) : '',
    unidadDeDosis: (producto?.unidadDeDosis as UnidadDeDosisDeAplicacion | null | undefined) ?? null,
    diasDeRetiroDeLeche: '',
    diasDeRetiroDeCarne: '',
    diasDeRetiroDeHuevos: '',
    descarga: descargaDelProducto(edicion, producto),
  };
}

const esEnteroDeDias = (texto: string): boolean => {
  const numero = Number(texto);
  return Number.isInteger(numero) && numero >= 0 && numero <= MAXIMO_DE_DIAS_DE_RETIRO;
};

const dosisEscrita = (texto: string): number => Number(sinMiles(texto.trim()));

/** El error de la dosis y su unidad (van juntas), con el campo donde se muestra. */
function errorDeDosis(edicion: EdicionDeAplicacion): Record<string, string> {
  const conDosis = edicion.dosis.trim() !== '';
  if (conDosis && !(dosisEscrita(edicion.dosis) > 0))
    return { dosis: 'Escriba la dosis como un número mayor que cero.' };
  if (conDosis && !edicion.unidadDeDosis) return { unidadDeDosis: 'Elija la unidad de la dosis.' };
  if (!conDosis && edicion.unidadDeDosis) return { dosis: 'Escriba la dosis o quite la unidad.' };
  return {};
}

function erroresDeDias(edicion: EdicionDeAplicacion): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const campo of ['diasDeRetiroDeLeche', 'diasDeRetiroDeCarne', 'diasDeRetiroDeHuevos'] as const) {
    const texto = edicion[campo].trim();
    if (texto && !esEnteroDeDias(texto)) errores[campo] = 'Escriba días enteros de 0 a 365.';
  }
  return errores;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeAplicacion(edicion: EdicionDeAplicacion): Record<string, string> {
  return {
    ...(edicion.productoId ? {} : { productoId: 'Elija el producto que se aplica.' }),
    ...(edicion.fecha ? {} : { fecha: 'Escriba la fecha de la aplicación.' }),
    ...errorDeDosis(edicion),
    ...erroresDeDias(edicion),
    ...erroresDeDescarga(edicion.descarga),
  };
}

/** Lo que falta para aplicar, dicho como instrucción; vacío si ya se puede. */
export function queFaltaParaAplicar(edicion: EdicionDeAplicacion): string {
  return Object.values(erroresDeAplicacion(edicion))[0] ?? '';
}

/** Los datos de la aplicación a un animal; `null` si aún falta algo. Cada animal lleva su propia clave de captura. */
export function datosDeAplicacion(
  edicion: EdicionDeAplicacion,
  animalId: string,
  claveDeCaptura: string,
): DatosDeAplicacion | null {
  if (queFaltaParaAplicar(edicion) || !edicion.productoId) return null;
  const dias = (texto: string): number | null => (texto.trim() === '' ? null : Number(texto));
  return {
    animalId,
    fecha: edicion.fecha,
    productoId: edicion.productoId,
    motivo: textoONulo(edicion.motivo),
    dosis: edicion.dosis.trim() ? dosisEscrita(edicion.dosis).toString() : null,
    unidadDeDosis: edicion.dosis.trim() ? edicion.unidadDeDosis : null,
    via: edicion.via,
    aplicadoPor: textoONulo(edicion.aplicadoPor),
    diasDeRetiroDeLeche: dias(edicion.diasDeRetiroDeLeche),
    diasDeRetiroDeCarne: dias(edicion.diasDeRetiroDeCarne),
    claveDeCaptura,
    descarga: descargaParaEnviar(edicion.descarga),
  };
}

const enDias = (dias: number): string => `${dias} ${dias === 1 ? 'día' : 'días'}`;

/** Los días escritos o, si no hay, los del producto. */
const diasQueValen = (escritos: string, delProducto: number): number =>
  escritos.trim() === '' ? delProducto : Number(escritos);

const retiroSoloDeCarne = (carne: number): string =>
  carne ? `Retiro de carne: ${enDias(carne)}.` : 'Sin retiro de carne.';

/**
 * Los días de retiro con que se va a aplicar: los escritos o, si están vacíos, los del producto. El servidor calcula
 * las fechas; aquí solo se avisa cuántos días son.
 */
export function textoDeRetiroDeAplicacion(
  edicion: EdicionDeAplicacion,
  producto: ProductoParaAplicar | undefined,
  sinLeche = false,
): string {
  if (!producto) return '';
  const huevos = Number(edicion.diasDeRetiroDeHuevos);
  const deHuevos = huevos > 0 ? ` Retiro de huevos: ${enDias(huevos)}.` : '';
  return retiroDeLecheYCarne(edicion, producto, sinLeche) + deHuevos;
}

function retiroDeLecheYCarne(edicion: EdicionDeAplicacion, producto: ProductoParaAplicar, sinLeche: boolean): string {
  const leche = diasQueValen(edicion.diasDeRetiroDeLeche, producto.diasDeRetiroDeLeche);
  const carne = diasQueValen(edicion.diasDeRetiroDeCarne, producto.diasDeRetiroDeCarne);
  if (sinLeche) return retiroSoloDeCarne(carne);
  if (!leche && !carne) return 'Sin retiro de leche ni de carne.';
  return `Retiro: leche ${leche ? enDias(leche) : 'ninguno'}, carne ${carne ? enDias(carne) : 'ninguno'}.`;
}
