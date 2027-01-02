import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { DatosDeVenta } from '../../servicios/ventas.api';
import { nombreDeLaUnidad, precioPorKilo, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';
import {
  datosDeLineasDeLote,
  errorDeLineas,
  lineaNueva,
  totalDeLineas,
  type LineaDeLote,
} from '../cabezas/lineas-de-lote';
import { textoDeCabezas } from '../cabezas/lotes-por-cabezas';
import { hayVariasFincas, type AnimalElegible } from '../traslados/seleccion-de-animales';
import { cuantosAnimales, erroresDeGuia, estaMalEscrito, numeroPositivoONulo } from './edicion-de-numeros';
import { erroresDeForzado, forzadoDe } from './forzado-de-retiro';
import type { ForzadoEscrito } from './forzado-de-retiro';

/** Lo que se escribe para registrar una venta de ganado. */
export interface EdicionDeVenta extends ForzadoEscrito {
  fecha: string;
  animales: AnimalElegible[];
  clienteId: string | null;
  /** Solo si el comprador no está en Clientes. */
  cliente: string;
  pesoTotal: string;
  /** Por libra o por kilo, según la unidad de la empresa; se guarda por kilo. */
  precioPorUnidad: string;
  precioTotal: string;
  moneda: string;
  guiaDeMovilizacion: string;
  fechaDeLaGuia: string;
  observaciones: string;
  /** Se venden cabezas de lotes, no animales con arete. */
  porCabezas: boolean;
  lineas: LineaDeLote[];
}

export const ventaNueva = (hoy: string = hoyEnIso()): EdicionDeVenta => ({
  fecha: hoy,
  animales: [],
  clienteId: null,
  cliente: '',
  pesoTotal: '',
  precioPorUnidad: '',
  precioTotal: '',
  moneda: MONEDA_BASE,
  guiaDeMovilizacion: '',
  fechaDeLaGuia: '',
  observaciones: '',
  motivoDeForzado: '',
  pideForzar: false,
  porCabezas: false,
  lineas: [lineaNueva()],
});

/** Cómo se escribe el peso en la empresa: lo que convierte el peso a kilos y la unidad del precio. */
export interface PesoDeLaVenta {
  enKilos: (texto: string) => number | null;
  unidad: UnidadDePeso;
}

/** Lo que falta de lo que se vende: los renglones de cabezas o los animales marcados. */
function erroresDeLoQueSale(edicion: EdicionDeVenta): Record<string, string> {
  if (edicion.porCabezas) {
    const lineas = errorDeLineas(edicion.lineas);
    return lineas ? { lineas } : {};
  }
  return edicion.animales.length ? {} : { animalIds: 'Marque los animales que se venden.' };
}

/** Una venta lleva animales o cabezas, nunca los dos. */
const loQueSale = (edicion: EdicionDeVenta) =>
  edicion.porCabezas
    ? { animalIds: [], lineasDeLote: datosDeLineasDeLote(edicion.lineas) }
    : { animalIds: edicion.animales.map((animal) => animal.id) };

/** Los errores del peso y de los dos precios. */
function erroresDePesoYPrecio(edicion: EdicionDeVenta, { enKilos, unidad }: PesoDeLaVenta): Record<string, string> {
  const errores: Record<string, string> = {};
  if (edicion.pesoTotal.trim() && enKilos(edicion.pesoTotal) === null)
    errores.pesoTotal = 'Escriba el peso como un número mayor que cero, con hasta 2 decimales, o déjelo vacío.';
  if (estaMalEscrito(edicion.precioPorUnidad, 4))
    errores.precioPorUnidad = `Escriba el precio por ${nombreDeLaUnidad(unidad)} como un número mayor que cero, con hasta 4 decimales.`;
  if (estaMalEscrito(edicion.precioTotal, 2))
    errores.precioTotal = 'Escriba el precio total como un número mayor que cero, con hasta 2 decimales.';
  return errores;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeVenta(edicion: EdicionDeVenta, peso: PesoDeLaVenta): Record<string, string> {
  const errores = {
    ...erroresDeGuia(edicion.guiaDeMovilizacion, edicion.fechaDeLaGuia),
    ...erroresDeForzado(edicion),
    ...erroresDePesoYPrecio(edicion, peso),
    ...erroresDeLoQueSale(edicion),
  };
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la venta.';
  if (!edicion.clienteId && !edicion.cliente.trim()) errores.clienteId = 'Elija al comprador o escriba su nombre.';
  return errores;
}

/** El peso, los precios y la moneda; sin ningún precio no se manda moneda. */
function datosDeDinero(edicion: EdicionDeVenta, { enKilos, unidad }: PesoDeLaVenta) {
  const peso = edicion.pesoTotal.trim() ? enKilos(edicion.pesoTotal) : null;
  const escrito = numeroPositivoONulo(edicion.precioPorUnidad, 4);
  const porKg = escrito === null ? null : precioPorKilo(escrito, unidad);
  const total = numeroPositivoONulo(edicion.precioTotal, 2);
  return {
    pesoTotalKg: peso === null ? null : peso.toFixed(2),
    precioPorKg: porKg,
    precioTotal: total,
    moneda: porKg || total ? edicion.moneda : null,
  };
}

/** Lo que se manda al servidor; `null` si aún falta algo. */
export function datosDeVenta(edicion: EdicionDeVenta, peso: PesoDeLaVenta): DatosDeVenta | null {
  if (Object.keys(erroresDeVenta(edicion, peso)).length) return null;
  const conGuia = edicion.guiaDeMovilizacion.trim() !== '';
  return {
    ...datosDeDinero(edicion, peso),
    fecha: edicion.fecha,
    ...loQueSale(edicion),
    clienteId: edicion.clienteId,
    cliente: edicion.clienteId ? null : textoONulo(edicion.cliente),
    guiaDeMovilizacion: textoONulo(edicion.guiaDeMovilizacion),
    fechaDeLaGuia: conGuia ? textoONulo(edicion.fechaDeLaGuia) : null,
    observaciones: textoONulo(edicion.observaciones),
    forzarRetiro: forzadoDe(edicion),
  };
}

/** Los animales elegidos están en más de una finca: una venta sale de una sola. */
export const ventaDeVariasFincas = (edicion: EdicionDeVenta): boolean => hayVariasFincas(edicion.animales);

/** La frase que explica qué va a pasar al guardar, para verla antes de tocar el botón. */
export function resumenDeVenta(edicion: EdicionDeVenta, comprador: string | null): string {
  const quien = comprador ?? (edicion.cliente.trim() || 'el comprador');
  const total = edicion.porCabezas ? totalDeLineas(edicion.lineas) : edicion.animales.length;
  const cuantos = edicion.porCabezas ? textoDeCabezas(total) : cuantosAnimales(total);
  const [venta, salida] = total === 1 ? ['Se venderá', 'saldrá'] : ['Se venderán', 'saldrán'];
  return (
    `${venta} ${cuantos} a ${quien} y ${salida} ${edicion.porCabezas ? 'de sus lotes' : 'del hato'}. ` +
    'La ley pide el documento de la venta al entregar el ganado: si todavía no lo tiene, la venta queda en Pendientes hasta que lo ligue.'
  );
}
