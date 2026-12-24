import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  ClaseDeDescuento,
  DatosDeDescuento,
  Descuento,
  FormaDeDescuento,
  SubtipoDeDeuda,
} from '../../servicios/descuentos.tipos';
import {
  datosEnLaLiquidacion,
  enLaLiquidacionDe,
  enLaLiquidacionVacia,
  type EdicionEnLaLiquidacion,
} from './edicion-en-la-liquidacion';
import { datosDelOficio, oficioDe, oficioVacio, type EdicionDelOficio } from '../embargos/edicion-del-oficio';
import { camposDeLaClase } from './campos-de-la-clase';
import { constanciaDe, constanciaVacia, datosDeConstancia, type EdicionDeConstancia } from './constancia-de-descuento';

export { camposDeLaClase, type CamposDeLaClase } from './campos-de-la-clase';
export { erroresDeDescuento } from './errores-de-la-edicion';

/** Lo que muestra cada campo de la ventana de un descuento, como texto. */
export interface EdicionDeDescuento extends EdicionDeConstancia, EdicionEnLaLiquidacion, EdicionDelOficio {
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
  /** El nombre del beneficiario que ya tiene, para decirlo al corregir. */
  beneficiarioNombre: string;
  /** `null`: el concepto de sistema de la clase. */
  conceptoId: string | null;
  autorizacionEscrita: boolean;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string;
  /** Por qué se corrige (obligatorio si baja el monto total; lo revisa el servidor). */
  motivo: string;
  /** El monto total al abrir para corregir, para notar si la deuda sube. */
  montoTotalOriginal: string;
  /** De qué era la deuda al abrir para corregir; `null` en un descuento nuevo. */
  subtipoOriginal: SubtipoDeDeuda | null;
  /** «Registrar otro igual» de un descuento anulado: la ventana recuerda que el documento puede ser el mismo. */
  copiaDeAnulado: boolean;
}

const SIN_MOTIVO_NI_COPIA = { motivo: '', copiaDeAnulado: false } as const;

const sinBeneficiarioNiConcepto = () => ({ beneficiarioTerceroId: null, beneficiarioNombre: '', conceptoId: null });

const beneficiarioYConceptoDe = (descuento: Descuento) => ({
  beneficiarioTerceroId: descuento.beneficiarioTerceroId,
  beneficiarioNombre: descuento.beneficiario?.nombre ?? '',
  conceptoId: descuento.conceptoId,
});

/** Lo de la liquidación, la constancia y el oficio, sin llenar o como está registrado. */
const partesVacias = () => ({ ...enLaLiquidacionVacia(), ...constanciaVacia(), ...oficioVacio() });

const partesDe = (descuento: Descuento) => ({
  ...enLaLiquidacionDe(descuento),
  ...constanciaDe(descuento),
  ...oficioDe(descuento.orden, descuento.expediente),
});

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
  ...sinBeneficiarioNiConcepto(),
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: '',
  ...partesVacias(),
  montoTotalOriginal: '',
  subtipoOriginal: null,
  ...SIN_MOTIVO_NI_COPIA,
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
  ...beneficiarioYConceptoDe(descuento),
  autorizacionEscrita: descuento.autorizacionEscrita,
  alcanzaAguinaldoYBono14: descuento.alcanzaAguinaldoYBono14,
  incluyeBonificacion: descuento.incluyeBonificacion,
  alimentosAtrasadosDesde: textoDeEdicion(descuento.alimentosAtrasadosDesde),
  ...partesDe(descuento),
  montoTotalOriginal: textoDeEdicion(descuento.montoTotal),
  subtipoOriginal: descuento.subtipoDeDeuda,
  ...SIN_MOTIVO_NI_COPIA,
});

/**
 * Una copia para registrar «otro igual» de un descuento que ya terminó: mismos datos, fecha de hoy y sin lo cobrado. El
 * documento no se hereda (CT arts. 61, 62 y 99): se conserva el tipo y quedan vacíos el número, la fecha y la autorización.
 */
export const edicionComoOtroIgual = (
  descuento: Descuento,
  datos: { nombre: string; fecha: string },
): EdicionDeDescuento => {
  const copia = edicionDe(descuento, datos.nombre);
  return {
    ...copia,
    id: null,
    montoTotalOriginal: '',
    subtipoOriginal: null,
    fechaDeInicio: datos.fecha,
    constanciaNumero: '',
    constanciaFecha: '',
    autorizacionEscrita: false,
    // Una orden nueva trae su propio oficio.
    ...oficioVacio(),
    copiaDeAnulado: descuento.estado === 'anulado',
  };
};

export const decimal = (texto: string): string | null => textoONulo(sinMiles(texto));

type DatosPropiosDeLaClase = Omit<
  DatosDeDescuento,
  | 'trabajadorId'
  | 'clase'
  | 'forma'
  | 'cuota'
  | 'porcentaje'
  | 'montoTotal'
  | 'fechaDeInicio'
  | keyof ReturnType<typeof datosDeConstancia>
>;

/** Los atrasos solo van en alimentos cuyo oficio manda cobrarlos. */
const atrasosDe = (edicion: EdicionDeDescuento, esAlimentos: boolean): string | null =>
  esAlimentos && edicion.traeAtrasos === 'si' ? textoONulo(edicion.alimentosAtrasadosDesde) : null;

/** Lo propio del embargo y de la clase, o `null` y apagado cuando la clase no lo usa. */
function datosDeLaClase(edicion: EdicionDeDescuento): DatosPropiosDeLaClase {
  const campos = camposDeLaClase(edicion.clase, edicion.subtipoDeDeuda);
  const deEmbargo = (texto: string): string | null => (campos.esEmbargo ? textoONulo(texto) : null);
  return {
    juzgado: deEmbargo(edicion.juzgado),
    expediente: deEmbargo(edicion.expediente),
    fechaDeNotificacion: deEmbargo(edicion.fechaDeNotificacion),
    beneficiarioTerceroId: campos.tieneBeneficiario ? edicion.beneficiarioTerceroId : null,
    autorizacionEscrita: campos.autorizacion !== 'no' && edicion.autorizacionEscrita,
    alcanzaAguinaldoYBono14: campos.esEmbargo && edicion.alcanzaAguinaldoYBono14,
    incluyeBonificacion: campos.esEmbargo && edicion.incluyeBonificacion,
    alimentosAtrasadosDesde: atrasosDe(edicion, campos.esAlimentos),
    ...datosEnLaLiquidacion(edicion, campos.esEmbargo, campos.esAlimentos),
    ...(campos.esEmbargo ? datosDelOficio(edicion, campos.esAlimentos) : {}),
  };
}

/** Lo que se manda al servidor: solo lo que la clase usa; lo demás va en `null` o apagado. */
export function datosDelDescuento(edicion: EdicionDeDescuento): DatosDeDescuento {
  const porcentaje = edicion.forma === 'porcentaje';
  const sinCuota = porcentaje || edicion.forma === 'vale_del_periodo';
  return {
    trabajadorId: edicion.trabajadorId ?? '',
    ...(edicion.conceptoId ? { conceptoId: edicion.conceptoId } : {}),
    clase: edicion.clase ?? 'otro_voluntario',
    forma: edicion.forma,
    cuota: sinCuota ? null : decimal(edicion.cuota),
    porcentaje: porcentaje ? decimal(edicion.porcentaje) : null,
    montoTotal: decimal(edicion.montoTotal),
    fechaDeInicio: edicion.fechaDeInicio,
    ...datosDeLaClase(edicion),
    ...datosDeConstancia(edicion.clase, edicion),
  };
}

/** Los datos para corregir: los mismos y el motivo, si se escribió. */
export const datosParaCorregir = (edicion: EdicionDeDescuento) => ({
  ...datosDelDescuento(edicion),
  motivo: textoONulo(edicion.motivo),
});
