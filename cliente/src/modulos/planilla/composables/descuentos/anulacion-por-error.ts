import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeAnticipoCorrecto, Descuento, DineroDeLaCaja } from '../../servicios/descuentos.tipos';
import type { ConstanciaDeEntrega } from '../../servicios/pagos.tipos';
import { lineasDeLoGuardado } from './efectivo-de-lo-guardado';

/** Las cuatro respuestas a «¿Salió el dinero de la caja?»; dos de ellas no son un error de registro. */
export type RespuestaDeLaCaja = DineroDeLaCaja | 'lo_devolvio' | 'no_se_cobrara';

export const RESPUESTAS_DE_LA_CAJA: { valor: RespuestaDeLaCaja; texto: string }[] = [
  { valor: 'no_salio', texto: 'No salió' },
  { valor: 'a_otra_persona', texto: 'Salió, pero se lo llevó otra persona' },
  { valor: 'lo_devolvio', texto: 'Salió y el trabajador lo devolvió' },
  { valor: 'no_se_cobrara', texto: 'Salió y no se le va a cobrar' },
];

/** Lo que se escribe al anular por error un anticipo entregado sin Bancos; nada viene elegido. */
export interface EdicionDeAnulacionPorError {
  dinero: RespuestaDeLaCaja | null;
  trabajadorId: string | null;
  monto: string;
  fecha: string;
  cuota: string;
  autorizacionEscrita: boolean;
  pagador: string;
  constancia: ConstanciaDeEntrega | '';
}

/** Se proponen el monto y la fecha del anticipo que se anula: es lo que casi siempre salió. */
export const anulacionPorErrorVacia = (monto = '', fecha = ''): EdicionDeAnulacionPorError => ({
  dinero: null,
  trabajadorId: null,
  monto,
  fecha,
  cuota: '',
  autorizacionEscrita: false,
  pagador: '',
  constancia: '',
});

/** Un anticipo ya entregado que no salió de Bancos ni de un retiro: se puede haber registrado mal. */
export const anticipoQuePuedeSerError = (descuento: Descuento): boolean =>
  descuento.clase === 'anticipo' &&
  descuento.estado !== 'por_pagar' &&
  !descuento.movimientoId &&
  (descuento.formaDePago === null || descuento.formaDePago === 'efectivo_sin_banco');

/** El que entró por Excel como saldo inicial: anularlo no mueve dinero y no se pregunta por la caja (§37.27, 1). */
export const anticipoCargado = ({ clase, fechaDeEntregaAnterior }: Descuento): boolean =>
  clase === 'anticipo' && !!fechaDeEntregaAnterior;

/** Qué se le explica a quien anula por error un anticipo cargado. */
export const lineasDelAnticipoCargado = (persona: string): string[] => [
  `Este anticipo se cargó como saldo inicial: anularlo no mueve dinero de la caja ni hace partida. A ${persona || 'la persona'} ya no se le descontará. Si antes se le descontó algo por este anticipo, devuélvaselo. Si este saldo está en la apertura, su contador debe corregirla.`,
  'Si el dinero lo recibió otra persona, cargue su anticipo con el Excel de descuentos, con la fecha real de entrega y lo que esa persona todavía debe, y pídale su firma o huella. Si el Excel no acepta la fecha, consulte a su contador.',
  'Si la persona ya lo pagó, registre un abono.',
  'Si no se le va a cobrar, elija «Se le perdona al trabajador».',
];

/** Por qué no se puede anular con esa respuesta, y qué hacer en su lugar; `null` si sí se anula. */
export function caminoEnLugarDeAnular(dinero: RespuestaDeLaCaja | null): string | null {
  if (dinero === 'lo_devolvio') return 'No se anula: cierre esta ventana y registre lo devuelto con «Abonos».';
  if (dinero === 'no_se_cobrara') return 'No es un error de registro: elija «Se le perdona al trabajador».';
  return null;
}

const decimal = (texto: string): string => sinMiles(texto.trim());
const esMonto = (texto: string): boolean => /^\d+(\.\d{1,2})?$/.test(texto) && Number(texto) > 0;
const MONTO = 'Escriba un monto con hasta dos decimales, por ejemplo 500.00.';

function erroresDeLaEntrega(edicion: EdicionDeAnulacionPorError): Record<string, string> {
  const errores: Record<string, string> = {};
  const largo = edicion.pagador.trim().length;
  if (largo < 3 || largo > 150) errores.pagador = 'Escriba quién entregó el efectivo (de 3 a 150 letras).';
  if (!edicion.constancia) errores.constancia = 'Indique si la persona firmó o puso su huella al recibir.';
  return errores;
}

type Original = Pick<Descuento, 'trabajadorId' | 'montoTotal' | 'diaDeRegistroDeLaEntrega'>;

/** La entrega a la otra persona no pasa del día en que se registró la original (§37.27, 4). */
function errorDeLaFecha({ fecha }: EdicionDeAnulacionPorError, original: Original): string | null {
  const tope = original.diaDeRegistroDeLaEntrega;
  if (!tope || !fecha || fecha <= tope) return null;
  return `La entrega no puede ser posterior al ${formatearFecha(tope)}, el día en que se registró este anticipo. Si el dinero se entregó después, regístrelo como un anticipo nuevo.`;
}

const centavos = (monto: string): number => Math.round(Number(monto) * 100);

/** Los centavos que el anticipo correcto se queda por debajo del registrado (negativo si pasa). */
function diferenciaEnCentavos(edicion: EdicionDeAnulacionPorError, { montoTotal }: Original): number {
  const monto = decimal(edicion.monto);
  return montoTotal && esMonto(monto) ? centavos(montoTotal) - centavos(monto) : 0;
}

function errorDelMonto(edicion: EdicionDeAnulacionPorError, original: Original): string | null {
  if (!esMonto(decimal(edicion.monto))) return MONTO;
  if (diferenciaEnCentavos(edicion, original) >= 0) return null;
  return `No puede pasar de ${formatearMonto(original.montoTotal!)}, que es lo que se había registrado. Registre la diferencia como otro anticipo.`;
}

/** Con un monto menor se pide confirmar, porque la diferencia vuelve a la caja o a lo guardado; si no, `null`. */
export function confirmacionDeMontoMenor(
  edicion: EdicionDeAnulacionPorError,
  original: Original,
  delDineroGuardado: boolean | null = false,
): string | null {
  if (edicion.dinero !== 'a_otra_persona') return null;
  const diferencia = diferenciaEnCentavos(edicion, original);
  if (diferencia <= 0) return null;
  const cuanto = formatearMonto((diferencia / 100).toFixed(2));
  // Nulo: no se sabe de dónde salió, y no se dice a dónde vuelve.
  const destinos = { si: ' al dinero guardado de las ventas', no: ' a la caja en libros' };
  const destino = delDineroGuardado === null ? '' : destinos[delDineroGuardado ? 'si' : 'no'];
  return `${cuanto} vuelven${destino}: cuente el efectivo. Si faltan, investigue el faltante.`;
}

/** El anticipo correcto, cuando el dinero salió a otra persona. */
function erroresDelCorrecto(edicion: EdicionDeAnulacionPorError, original: Original): Record<string, string> {
  const errores = erroresDeLaEntrega(edicion);
  if (!edicion.trabajadorId) errores.trabajadorId = 'Elija quién recibió el dinero.';
  else if (edicion.trabajadorId === original.trabajadorId)
    errores.trabajadorId = 'El anticipo correcto es de otra persona.';
  const delMonto = errorDelMonto(edicion, original);
  if (delMonto) errores.monto = delMonto;
  const deLaFecha = errorDeLaFecha(edicion, original);
  if (deLaFecha) errores.fecha = deLaFecha;
  if (decimal(edicion.cuota) && !esMonto(decimal(edicion.cuota))) errores.cuota = MONTO;
  return errores;
}

export function erroresPorError(edicion: EdicionDeAnulacionPorError, original: Original): Record<string, string> {
  if (!edicion.dinero) return { dineroDeLaCaja: 'Diga si el dinero salió de la caja.' };
  const camino = caminoEnLugarDeAnular(edicion.dinero);
  if (camino) return { dineroDeLaCaja: camino };
  return edicion.dinero === 'a_otra_persona' ? erroresDelCorrecto(edicion, original) : {};
}

const correctoDe = (edicion: EdicionDeAnulacionPorError): DatosDeAnticipoCorrecto => ({
  trabajadorId: edicion.trabajadorId ?? '',
  monto: decimal(edicion.monto),
  pagador: edicion.pagador.trim(),
  constancia: edicion.constancia as ConstanciaDeEntrega,
  fecha: textoONulo(edicion.fecha),
  cuota: textoONulo(decimal(edicion.cuota)),
  autorizacionEscrita: edicion.autorizacionEscrita,
});

/** Lo que además se manda al anular un anticipo por error. */
export function datosPorError(edicion: EdicionDeAnulacionPorError) {
  const dinero = edicion.dinero as DineroDeLaCaja;
  return { dineroDeLaCaja: dinero, ...(dinero === 'a_otra_persona' ? { correcto: correctoDe(edicion) } : {}) };
}

const reversaDe = (conContabilidad: boolean): string[] => [
  `No se le cobra nada: el anticipo queda como si no se hubiera registrado${conContabilidad ? ' y la contabilidad reversa la entrega con la fecha de hoy' : ''}. Hacen falta los permisos de anular y de condonar.`,
  'Si hay un papel firmado o con huella, consérvelo: queda marcado en el reporte.',
];

const EFECTIVO_QUE_VUELVE =
  'Cuente el efectivo. Si está, deposítelo y clasifique el depósito contra la caja general de planilla, no como ingreso. Si no está, investigue el faltante.';

/**
 * Qué hacer con el efectivo que vuelve. Lo que salió del dinero guardado vuelve allí; lo demás, con Bancos activo, vuelve
 * a la caja en libros y hay que depositarlo (§37.27, 3).
 */
export function lineasDelEfectivo(
  edicion: EdicionDeAnulacionPorError,
  original: Original,
  { bancosActivo = false, delDineroGuardado = false },
): string[] {
  const { dinero } = edicion;
  const esMenor = dinero === 'a_otra_persona' && diferenciaEnCentavos(edicion, original) > 0;
  if (delDineroGuardado) return lineasDeLoGuardado({ dinero, esMenor, bancosActivo });
  if (!bancosActivo) return [];
  if (dinero === 'no_salio') return [EFECTIVO_QUE_VUELVE, 'Si el dinero no está, no use esta respuesta.'];
  return esMenor ? [EFECTIVO_QUE_VUELVE] : [];
}

/** Qué va a pasar según la respuesta sobre la caja. */
export function lineasDelAnticipoPorError(
  edicion: EdicionDeAnulacionPorError | undefined,
  conContabilidad = true,
): string[] {
  if (!edicion?.dinero) return ['Diga si el dinero salió de la caja.'];
  const camino = caminoEnLugarDeAnular(edicion.dinero);
  if (camino) return [camino];
  const reversa = reversaDe(conContabilidad);
  if (edicion.dinero === 'no_salio') return reversa;
  const monto = esMonto(decimal(edicion.monto)) ? ` de ${formatearMonto(decimal(edicion.monto))}` : '';
  return [...reversa, `En el mismo paso se registra el anticipo correcto${monto}, ya entregado.`];
}
