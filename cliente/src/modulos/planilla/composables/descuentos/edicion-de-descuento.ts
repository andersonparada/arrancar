import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ClaseDeDescuento, DatosDeDescuento, Descuento, FormaDeDescuento } from '../../servicios/descuentos.tipos';
import { datosEnLaLiquidacion, erroresEnLaLiquidacion, type EdicionEnLaLiquidacion } from './edicion-en-la-liquidacion';
import { camposDeLaClase } from './campos-de-la-clase';
import {
  constanciaDe,
  constanciaVacia,
  datosDeConstancia,
  erroresDeConstancia,
  type EdicionDeConstancia,
} from './constancia-de-descuento';

export { camposDeLaClase, type CamposDeLaClase } from './campos-de-la-clase';

/** Lo que muestra cada campo de la ventana de un descuento, como texto. */
export interface EdicionDeDescuento extends EdicionDeConstancia, EdicionEnLaLiquidacion {
  abierta: boolean;
  /** El descuento que se corrige; `null` al crear uno nuevo. */
  id: string | null;
  trabajadorId: string | null;
  /** Para decir de quién es al corregirlo. */
  trabajadorNombre: string;
  clase: ClaseDeDescuento | null;
  forma: FormaDeDescuento;
  cuota: string;
  porcentaje: string;
  montoTotal: string;
  fechaDeInicio: string;
  juzgado: string;
  expediente: string;
  fechaDeNotificacion: string;
  beneficiarioTerceroId: string | null;
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string;
  /** Por qué se corrige (obligatorio si baja el monto total; lo revisa el servidor). */
  motivo: string;
  /** «Registrar otro igual» de un descuento anulado: la ventana recuerda que el documento puede ser el mismo. */
  copiaDeAnulado: boolean;
}

/** La ventana abierta para un descuento nuevo; `fecha` es hoy y `trabajadorId` ya viene si se abre desde la ficha. */
export const edicionNueva = (datos: { trabajadorId?: string | null; fecha: string }): EdicionDeDescuento => ({
  abierta: true,
  id: null,
  trabajadorId: datos.trabajadorId ?? null,
  trabajadorNombre: '',
  clase: null,
  forma: 'cuota',
  cuota: '',
  porcentaje: '',
  montoTotal: '',
  fechaDeInicio: datos.fecha,
  juzgado: '',
  expediente: '',
  fechaDeNotificacion: '',
  beneficiarioTerceroId: null,
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: '',
  enLaLiquidacion: null,
  montoEnLaLiquidacion: '',
  alcanzaIndemnizacion: false,
  ...constanciaVacia(),
  motivo: '',
  copiaDeAnulado: false,
});

/** La ventana abierta con lo registrado, para corregirlo. */
export const edicionDe = (descuento: Descuento, nombre: string): EdicionDeDescuento => ({
  abierta: true,
  id: descuento.id,
  trabajadorId: descuento.trabajadorId,
  trabajadorNombre: nombre,
  clase: descuento.clase,
  forma: descuento.forma,
  cuota: textoDeEdicion(descuento.cuota),
  porcentaje: textoDeEdicion(descuento.porcentaje),
  montoTotal: textoDeEdicion(descuento.montoTotal),
  fechaDeInicio: descuento.fechaDeInicio,
  juzgado: textoDeEdicion(descuento.juzgado),
  expediente: textoDeEdicion(descuento.expediente),
  fechaDeNotificacion: textoDeEdicion(descuento.fechaDeNotificacion),
  beneficiarioTerceroId: descuento.beneficiarioTerceroId,
  autorizacionEscrita: descuento.autorizacionEscrita,
  alcanzaAguinaldoYBono14: descuento.alcanzaAguinaldoYBono14,
  incluyeBonificacion: descuento.incluyeBonificacion,
  alimentosAtrasadosDesde: textoDeEdicion(descuento.alimentosAtrasadosDesde),
  enLaLiquidacion: descuento.enLaLiquidacion,
  montoEnLaLiquidacion: textoDeEdicion(descuento.montoEnLaLiquidacion),
  alcanzaIndemnizacion: descuento.alcanzaIndemnizacion,
  ...constanciaDe(descuento),
  motivo: '',
  copiaDeAnulado: false,
});

/**
 * Una copia para registrar «otro igual» de un descuento que ya terminó: mismos datos, fecha de hoy y sin lo cobrado. Es un
 * descuento nuevo, así que el documento que lo respalda no se hereda (CT arts. 61, 62 y 99): se conserva de qué es la deuda
 * y el tipo de documento, y quedan vacíos el número, la fecha y la referencia de la autorización escrita. En un embargo
 * la orden es la misma y se queda con su juzgado y su expediente.
 */
export const edicionComoOtroIgual = (
  descuento: Descuento,
  datos: { nombre: string; fecha: string },
): EdicionDeDescuento => {
  const copia = edicionDe(descuento, datos.nombre);
  return {
    ...copia,
    id: null,
    fechaDeInicio: datos.fecha,
    constanciaNumero: '',
    constanciaFecha: '',
    autorizacionEscrita: camposDeLaClase(copia.clase).autorizacion === 'no' && copia.autorizacionEscrita,
    copiaDeAnulado: descuento.estado === 'anulado',
  };
};

const decimal = (texto: string): string | null => textoONulo(texto.replace(',', '.'));

type DatosPropiosDeLaClase = Omit<
  DatosDeDescuento,
  | 'trabajadorId'
  | 'clase'
  | 'forma'
  | 'cuota'
  | 'porcentaje'
  | 'montoTotal'
  | 'fechaDeInicio'
  | 'subtipoDeDeuda'
  | 'constanciaTipo'
  | 'constanciaNumero'
  | 'constanciaFecha'
>;

/** Lo propio del embargo y de la clase, o `null` y apagado cuando la clase no lo usa. */
function datosDeLaClase(edicion: EdicionDeDescuento): DatosPropiosDeLaClase {
  const campos = camposDeLaClase(edicion.clase);
  const deEmbargo = (texto: string): string | null => (campos.esEmbargo ? textoONulo(texto) : null);
  return {
    juzgado: deEmbargo(edicion.juzgado),
    expediente: deEmbargo(edicion.expediente),
    fechaDeNotificacion: deEmbargo(edicion.fechaDeNotificacion),
    beneficiarioTerceroId: campos.tieneBeneficiario ? edicion.beneficiarioTerceroId : null,
    autorizacionEscrita: campos.autorizacion !== 'no' && edicion.autorizacionEscrita,
    alcanzaAguinaldoYBono14: campos.esEmbargo && edicion.alcanzaAguinaldoYBono14,
    incluyeBonificacion: campos.esEmbargo && edicion.incluyeBonificacion,
    alimentosAtrasadosDesde: campos.esAlimentos ? textoONulo(edicion.alimentosAtrasadosDesde) : null,
    ...datosEnLaLiquidacion(edicion, campos.esEmbargo, campos.esAlimentos),
  };
}

/** Lo que se manda al servidor: solo lo que la clase usa; lo demás va en `null` o apagado. */
export function datosDelDescuento(edicion: EdicionDeDescuento): DatosDeDescuento {
  const porcentaje = edicion.forma === 'porcentaje';
  return {
    trabajadorId: edicion.trabajadorId ?? '',
    clase: edicion.clase ?? 'otro_voluntario',
    forma: edicion.forma,
    cuota: porcentaje ? null : decimal(edicion.cuota),
    porcentaje: porcentaje ? decimal(edicion.porcentaje) : null,
    montoTotal: decimal(edicion.montoTotal),
    fechaDeInicio: edicion.fechaDeInicio,
    ...datosDeLaClase(edicion),
    ...datosDeConstancia(edicion.clase, edicion),
  };
}

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const ES_PORCENTAJE = /^\d{1,3}(\.\d{1,4})?$/;
const FALTA = 'Este dato es obligatorio.';
const MONTO = 'Escriba un monto con hasta dos decimales, por ejemplo 250.50.';

function errorDelPorcentaje(edicion: EdicionDeDescuento): Record<string, string> {
  const valor = decimal(edicion.porcentaje);
  if (valor === null) return { porcentaje: FALTA };
  const valido = ES_PORCENTAJE.test(valor) && Number(valor) > 0 && Number(valor) <= 100;
  return valido ? {} : { porcentaje: 'Escriba un porcentaje de más de 0 a 100, con hasta cuatro decimales.' };
}

function erroresDeLaCuota(edicion: EdicionDeDescuento): Record<string, string> {
  if (edicion.forma === 'porcentaje') return errorDelPorcentaje(edicion);
  const cuota = decimal(edicion.cuota);
  if (cuota === null) return { cuota: FALTA };
  return ES_DECIMAL.test(cuota) && Number(cuota) > 0 ? {} : { cuota: MONTO };
}

const SIN_MONTO_TOTAL =
  'Escriba cuánto debe en total: sin el monto total no se sabe el saldo ni cuándo termina de descontarse.';

function erroresDelMontoTotal(edicion: EdicionDeDescuento): Record<string, string> {
  const total = decimal(edicion.montoTotal);
  if (total === null)
    return camposDeLaClase(edicion.clase).montoTotalObligatorio ? { montoTotal: SIN_MONTO_TOTAL } : {};
  return ES_DECIMAL.test(total) && Number(total) > 0 ? {} : { montoTotal: MONTO };
}

function erroresDelEmbargo(edicion: EdicionDeDescuento): Record<string, string> {
  if (!camposDeLaClase(edicion.clase).esEmbargo) return {};
  const errores: Record<string, string> = {};
  if (!edicion.juzgado.trim()) errores.juzgado = 'Escriba el juzgado que ordenó el embargo.';
  if (!edicion.expediente.trim()) errores.expediente = 'Escriba el número de expediente de la orden.';
  if (!edicion.fechaDeNotificacion) errores.fechaDeNotificacion = 'Escriba la fecha en que se notificó la orden.';
  return { ...errores, ...erroresEnLaLiquidacion(edicion) };
}

const SIN_AUTORIZACION = 'Un descuento voluntario necesita la autorización escrita de la persona.';

function erroresDeLaClase(edicion: EdicionDeDescuento): Record<string, string> {
  if (!edicion.clase) return {};
  const sinAutorizar = camposDeLaClase(edicion.clase).autorizacion === 'obligatoria' && !edicion.autorizacionEscrita;
  return {
    ...erroresDeLaCuota(edicion),
    ...erroresDelMontoTotal(edicion),
    ...erroresDelEmbargo(edicion),
    ...erroresDeConstancia(edicion.clase, edicion),
    ...(sinAutorizar ? { autorizacionEscrita: SIN_AUTORIZACION } : {}),
  };
}

/** Errores por campo que se ven sin el servidor; el servidor revisa las reglas de fondo. */
export function erroresDeDescuento(edicion: EdicionDeDescuento): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.id && !edicion.trabajadorId) errores.trabajadorId = 'Elija la persona.';
  if (!edicion.id && !edicion.clase) errores.clase = 'Elija qué clase de descuento es.';
  if (!edicion.fechaDeInicio) errores.fechaDeInicio = 'Escriba desde qué fecha se descuenta.';
  return { ...errores, ...erroresDeLaClase(edicion) };
}

/** Los datos para corregir: los mismos y el motivo, si se escribió. */
export const datosParaCorregir = (edicion: EdicionDeDescuento) => ({
  ...datosDelDescuento(edicion),
  motivo: textoONulo(edicion.motivo),
});
