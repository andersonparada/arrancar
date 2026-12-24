import { camposDeLaClase } from './campos-de-la-clase';
import { erroresDelCambioDeSubtipo } from './cambios-del-monto';
import { erroresDeConstancia } from './constancia-de-descuento';
import { decimal, type EdicionDeDescuento } from './edicion-de-descuento';
import { erroresEnLaLiquidacion } from './edicion-en-la-liquidacion';
import { erroresDelOficio } from '../embargos/errores-del-oficio';

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const ES_PORCENTAJE = /^\d{1,3}(\.\d{1,4})?$/;
const FALTA = 'Este dato es obligatorio.';
const MONTO = 'Escriba un monto mayor que cero, con hasta dos decimales, por ejemplo 250.50.';

function errorDelPorcentaje(edicion: EdicionDeDescuento): Record<string, string> {
  const valor = decimal(edicion.porcentaje);
  if (valor === null) return { porcentaje: FALTA };
  const valido = ES_PORCENTAJE.test(valor) && Number(valor) > 0 && Number(valor) <= 100;
  return valido ? {} : { porcentaje: 'Escriba un porcentaje de más de 0 a 100, con hasta cuatro decimales.' };
}

function erroresDeLaCuota(edicion: EdicionDeDescuento): Record<string, string> {
  if (edicion.forma === 'porcentaje') return errorDelPorcentaje(edicion);
  if (edicion.forma === 'vale_del_periodo') return {};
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
  if (!edicion.fechaDeNotificacion)
    errores.fechaDeNotificacion = 'Escriba la fecha en que la empresa recibió la orden.';
  const esAlimentos = camposDeLaClase(edicion.clase).esAlimentos;
  return { ...errores, ...erroresEnLaLiquidacion(edicion), ...erroresDelOficio(edicion, esAlimentos) };
}

const SIN_BENEFICIARIO = 'Elija quién recibe lo descontado. Si no está, regístrelo antes en Terceros.';

function erroresDelBeneficiario(edicion: EdicionDeDescuento): Record<string, string> {
  const falta = camposDeLaClase(edicion.clase).tieneBeneficiario && !edicion.beneficiarioTerceroId;
  return falta ? { beneficiarioTerceroId: SIN_BENEFICIARIO } : {};
}

const SIN_AUTORIZACION = 'Un descuento voluntario necesita la autorización escrita de la persona.';

function erroresDeLaClase(edicion: EdicionDeDescuento): Record<string, string> {
  if (!edicion.clase) return {};
  const sinAutorizar = camposDeLaClase(edicion.clase).autorizacion === 'obligatoria' && !edicion.autorizacionEscrita;
  return {
    ...erroresDeLaCuota(edicion),
    ...erroresDelMontoTotal(edicion),
    ...erroresDelEmbargo(edicion),
    ...erroresDelBeneficiario(edicion),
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
  return { ...errores, ...erroresDeLaClase(edicion), ...erroresDelCambioDeSubtipo(edicion) };
}
