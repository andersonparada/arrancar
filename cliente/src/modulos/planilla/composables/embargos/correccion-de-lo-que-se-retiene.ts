/**
 * Corregir con otra persona lo que una planilla ya aplicó: lo que se retiene, o la clase (alimentos o embargo común).
 * Solo cuando el oficio siempre lo dijo así; lo que el juez cambió va con la orden que continúa.
 */
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { CorreccionDeLoQuePide } from '../../servicios/embargos-de-mas.tipos';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { estaPendiente } from '../descuentos/detalles-del-embargo';
import type { EdicionDeDescuento } from '../descuentos/edicion-de-descuento';
import { camposDeLaMedida, erroresEnLaLiquidacion } from '../descuentos/edicion-en-la-liquidacion';

export type QuePaso = 'siempre' | 'juez' | null;

export const EL_JUEZ_LO_CAMBIO =
  'Entonces no se corrige: registre la resolución del juez en «Resoluciones», termine esta orden y registre otra con lo que ahora manda.';

const YA_PEDIDO = 'Ya se pidió este cambio y espera a otra persona: resuélvalo o retírelo antes.';

const aplicada = ({ aplicado, descontado, estado, terminadoPor }: Descuento): boolean =>
  (aplicado ?? Number(descontado ?? 0) > 0) &&
  (estado === 'vigente' || (estado === 'terminado' && terminadoPor === 'cubierto'));

const DE_LA_CLASE = {
  embargo_alimentos: { texto: 'No eran alimentos: es un embargo común', boton: 'No eran alimentos' },
  embargo_comun: { texto: 'Sí eran alimentos: es una pensión', boton: 'Sí eran alimentos: es una pensión' },
};

/** Las partes que solo aparecen en una orden que una planilla ya usó. */
export function partesDeLoRetenido(descuento: Descuento) {
  if (!aplicada(descuento)) return [];
  const bloqueo = (tipo: 'corregir_lo_que_pide' | 'corregir_clase') =>
    estaPendiente(descuento, tipo) ? YA_PEDIDO : null;
  const loQuePide = {
    valor: 'lo_que_pide' as const,
    texto: 'Lo que se retiene (cuota, porcentaje o total)',
    bloqueo: bloqueo('corregir_lo_que_pide'),
  };
  const deClase = DE_LA_CLASE[descuento.clase as keyof typeof DE_LA_CLASE];
  if (!deClase || descuento.orden?.ordenOriginalId) return [loQuePide];
  return [loQuePide, { valor: 'clase' as const, ...deClase, bloqueo: bloqueo('corregir_clase') }];
}

export interface EdicionDeLoRetenido {
  edicion: EdicionDeDescuento;
  documentoDeRespaldo: string;
  motivo: string;
  quePaso: QuePaso;
}

const ES_MONTO = /^\d+(\.\d{1,2})?$/;
const limpio = (texto: string): string => sinMiles(texto.trim());
const ES_PORCENTAJE = /^\d+(\.\d{1,4})?$/;
const esPositivo = (texto: string, forma = ES_MONTO): boolean => forma.test(limpio(texto)) && Number(limpio(texto)) > 0;

function erroresDeLoEscrito(edicion: EdicionDeDescuento): Record<string, string> {
  const errores: Record<string, string> = {};
  if (edicion.forma === 'porcentaje') {
    if (!esPositivo(edicion.porcentaje, ES_PORCENTAJE) || Number(limpio(edicion.porcentaje)) > 100) {
      errores.porcentaje = 'Escriba el porcentaje, mayor que cero y hasta 100, con hasta cuatro decimales.';
    }
  } else if (!esPositivo(edicion.cuota)) {
    errores.cuota = 'Escriba la cuota, mayor que cero, por ejemplo 500.00.';
  }
  if (limpio(edicion.montoTotal) && !esPositivo(edicion.montoTotal)) {
    errores.montoTotal = 'Escriba el total, mayor que cero, o déjelo vacío si la orden no lo dice.';
  }
  return errores;
}

function erroresDelFiniquito(edicion: EdicionDeDescuento): Record<string, string> {
  if (edicion.enLaLiquidacion === 'porcentaje_de_la_orden' && edicion.forma !== 'porcentaje') {
    return { enLaLiquidacion: 'Esta opción solo sirve cuando la orden se descuenta como porcentaje.' };
  }
  return erroresEnLaLiquidacion(edicion);
}

const fueraDeLargo = (texto: string, minimo: number, maximo: number): boolean =>
  texto.trim().length < minimo || texto.trim().length > maximo;

export function erroresDelRespaldo({ documentoDeRespaldo, motivo }: EdicionDeLoRetenido): Record<string, string> {
  return {
    ...(fueraDeLargo(documentoDeRespaldo, 3, 150) && {
      documentoDeRespaldo: 'Escriba qué papel lo demuestra, por ejemplo «Oficio 123 del juzgado».',
    }),
    ...(fueraDeLargo(motivo, 10, 300) && { motivo: 'Escriba el motivo (de 10 a 300 letras).' }),
  };
}

const igualQueAntes = (edicion: EdicionDeDescuento, antes: Descuento): boolean =>
  JSON.stringify(datosDeLoQuePide(edicion)) === JSON.stringify(datosDeLoQuePide(edicionDeAntes(edicion, antes)));

const edicionDeAntes = (edicion: EdicionDeDescuento, antes: Descuento): EdicionDeDescuento => ({
  ...edicion,
  forma: antes.forma,
  cuota: antes.cuota ?? '',
  porcentaje: antes.porcentaje ?? '',
  montoTotal: antes.montoTotal ?? '',
  enLaLiquidacion: antes.enLaLiquidacion,
  montoEnLaLiquidacion: antes.montoEnLaLiquidacion ?? '',
  alcanzaIndemnizacion: antes.alcanzaIndemnizacion,
});

export function erroresDeLoQuePide(datos: EdicionDeLoRetenido, antes: Descuento): Record<string, string> {
  if (datos.quePaso !== 'siempre') {
    return { quePaso: datos.quePaso === 'juez' ? EL_JUEZ_LO_CAMBIO : 'Responda qué pasó con el oficio.' };
  }
  const errores = {
    ...erroresDeLoEscrito(datos.edicion),
    ...erroresDelFiniquito(datos.edicion),
    ...erroresDelRespaldo(datos),
  };
  if (Object.keys(errores).length || !igualQueAntes(datos.edicion, antes)) return errores;
  const campo = datos.edicion.forma === 'porcentaje' ? 'porcentaje' : 'cuota';
  return { [campo]: 'La orden ya dice eso: cambie lo que esté mal escrito.' };
}

const indemnizacionDe = (edicion: EdicionDeDescuento): boolean =>
  camposDeLaMedida(edicion, true).pideIndemnizacion && edicion.alcanzaIndemnizacion;

/** Lo escrito, como lo pide el servidor: solo lo que la forma usa. */
function datosDeLoQuePide(edicion: EdicionDeDescuento) {
  const porcentaje = edicion.forma === 'porcentaje';
  const numero = (texto: string) => (limpio(texto) ? String(Number(limpio(texto))) : null);
  return {
    forma: edicion.forma as CorreccionDeLoQuePide['forma'],
    cuota: porcentaje ? null : numero(edicion.cuota),
    porcentaje: porcentaje ? numero(edicion.porcentaje) : null,
    montoTotal: numero(edicion.montoTotal),
    enLaLiquidacion: edicion.enLaLiquidacion,
    montoEnLaLiquidacion: edicion.enLaLiquidacion === 'monto_ordenado' ? numero(edicion.montoEnLaLiquidacion) : null,
    alcanzaIndemnizacion: edicion.clase === 'embargo_alimentos' ? indemnizacionDe(edicion) : null,
  };
}

export const correccionDeLoQuePide = (datos: EdicionDeLoRetenido): CorreccionDeLoQuePide => ({
  ...datosDeLoQuePide(datos.edicion),
  documentoDeRespaldo: datos.documentoDeRespaldo.trim(),
  motivo: datos.motivo.trim(),
});

/** «Q500.00 por planilla, hasta Q5,000.00 en total». */
function loQueDice({ forma, cuota, porcentaje, montoTotal }: ReturnType<typeof datosDeLoQuePide>): string {
  const cada =
    forma === 'porcentaje'
      ? `${formatearCantidad(porcentaje, '%')} de la base`
      : `${formatearMonto(cuota)} ${forma === 'monto_mensual' ? 'como tope por mes' : 'por planilla'}`;
  return montoTotal === null ? cada : `${cada}, hasta ${formatearMonto(montoTotal)} en total`;
}

export function resumenDeLoQuePide(datos: EdicionDeLoRetenido, antes: Descuento, persona: string): string {
  const hoy = loQueDice(datosDeLoQuePide(edicionDeAntes(datos.edicion, antes)));
  return `En la orden de ${persona}: hoy dice ${hoy}; quedará ${loQueDice(datosDeLoQuePide(datos.edicion))}. Lo autoriza otra persona y mientras tanto rige lo de antes. Si ya se le retuvo de más, después se pide devolverlo.`;
}
