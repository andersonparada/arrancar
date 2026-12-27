import { camposDeLaClase } from './campos-de-la-clase';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { AccionDeCierre, CausaDeAnulacion, Procedencia } from './cierre-de-descuento';
import {
  anticipoCargado,
  anticipoQuePuedeSerError,
  lineasDelAnticipoCargado,
  lineasDelAnticipoPorError,
  lineasDelEfectivo,
  type EdicionDeAnulacionPorError,
} from './anulacion-por-error';
import {
  TRATAMIENTOS_POR_OMISION,
  perdonaElSaldo,
  queSePerdona,
  tratamientoDe,
  type TratamientosDeCondonacion,
} from './condonacion-de-descuento';

/** Lo que pasa con el saldo al cerrar, o `null` si no se perdona nada. */
function lineaDelPerdon(
  descuento: Descuento,
  accion: AccionDeCierre,
  tratamientos: TratamientosDeCondonacion,
): string | null {
  if (!perdonaElSaldo(descuento, accion)) return null;
  return [
    `Queda un saldo de ${formatearMonto(descuento.saldo)} sin cobrar: al cerrarlo se perdona, es decir, se deja de cobrar a la persona. Hace falta el permiso de condonar.`,
    ...queSePerdona(descuento, tratamientoDe(descuento, tratamientos)),
  ].join(' ');
}

/** Anular por error no condona; en daños se reversa la partida y en lo demás la salida del dinero se revisa aparte. */
const lineasPorError = ({ subtipoDeDeuda }: Descuento, conContabilidad: boolean): string[] => {
  const sinPerdon =
    'No se le perdona nada: la deuda queda como si no se hubiera registrado. Hacen falta los permisos de anular y de condonar.';
  if (!conContabilidad) return [sinPerdon];
  const partidas =
    subtipoDeDeuda === 'danos'
      ? 'La contabilidad reversa las partidas de la deuda con la fecha de hoy.'
      : 'Si ya registró la salida del dinero o la venta contra esta cuenta, revísela con su contador.';
  return [sinPerdon, partidas];
};

const SOLO_SIN_DESCONTAR = 'Solo se puede si ninguna planilla aprobada lo descontó.';
const LINEA_DE_ANULAR = `Se anula como si no se hubiera registrado. ${SOLO_SIN_DESCONTAR}`;

const DE_UN_RETIRO =
  'Este anticipo se entregó con el efectivo de un retiro. Anularlo le perdona el saldo a la persona; no mueve el banco ni devuelve efectivo. Si no recibió el dinero, no lo anule ni lo termine: deposite ese efectivo aparte de lo que sobró del retiro y regístrelo en "Abonos", con el motivo "Efectivo no entregado". Si ya se le descontó algo, devuélvaselo antes';

const SIN_PERDON = ['Deja de descontarse desde la próxima planilla. Lo ya descontado se queda como está.'];

const SIN_PERDON_DE_EMBARGO = [
  'Deja de retenerse desde la próxima planilla. Lo ya retenido no es de la empresa: se entrega o se devuelve según lo que ordene el juzgado.',
];

/** Terminar por error de registro no lleva resolución y siempre lo autoriza otra persona. */
const POR_ERROR_DE_REGISTRO = [
  'Queda solicitado: la orden sigue vigente y reteniendo hasta que otra persona lo autorice.',
  'Lo ya retenido no es de la empresa: queda guardado. No se entrega al acreedor; después se pide devolvérselo a la persona.',
];

const ELIJA = 'Elija si se registró por error o si se le perdona al trabajador.';

interface Eleccion {
  causa: CausaDeAnulacion | null;
  porError?: EdicionDeAnulacionPorError | undefined;
  /** Solo al terminar un embargo mal registrado. */
  porErrorDeRegistro?: boolean | undefined;
  persona?: string | undefined;
  bancosActivo?: boolean | undefined;
  /** El anticipo salió del dinero guardado de las ventas. */
  delDineroGuardado?: boolean | undefined;
  /** Si todavía no se sabe de dónde salió, no se dice qué hacer con el efectivo. */
  procedencia?: Procedencia | undefined;
  /** Sin Contabilidad activa no se habla de partidas. */
  conContabilidad?: boolean | undefined;
}

const NO_SE_AVERIGUO =
  'No se pudo averiguar de dónde salió este dinero. No lo deposite ni lo anote todavía: al anular, lea el aviso, que dice ' +
  'a dónde volvió.';

/** Qué hacer con el efectivo, cuando ya se sabe de dónde salió. */
function lineasDeLaProcedencia(descuento: Descuento, eleccion: Eleccion): string[] {
  const { porError, bancosActivo, delDineroGuardado, procedencia = 'sabida' } = eleccion;
  if (!porError?.dinero || procedencia === 'averiguando') return [];
  if (procedencia === 'no_se_sabe') return [NO_SE_AVERIGUO];
  return lineasDelEfectivo(porError, descuento, { bancosActivo, delDineroGuardado });
}

function lineasDelAnticipo(descuento: Descuento, eleccion: Eleccion): string[] {
  const { porError, persona = '', conContabilidad } = eleccion;
  if (anticipoCargado(descuento)) return lineasDelAnticipoCargado(persona);
  return [...lineasDelAnticipoPorError(porError, conContabilidad), ...lineasDeLaProcedencia(descuento, eleccion)];
}

/** Donde anular por error es distinto de perdonar, no se habla de perdonar sin haberlo elegido; `null` si no aplica. */
function lineasSinPerdonar(descuento: Descuento, eleccion: Eleccion): string[] | null {
  const { causa } = eleccion;
  const esDeuda = descuento.clase === 'deuda_con_el_patrono';
  if (causa === 'condonacion' || (!esDeuda && !anticipoQuePuedeSerError(descuento))) return null;
  if (causa === null) return [SOLO_SIN_DESCONTAR, ELIJA];
  if (!esDeuda) return lineasDelAnticipo(descuento, eleccion);
  return [LINEA_DE_ANULAR, ...lineasPorError(descuento, eleccion.conContabilidad ?? true)];
}

function lineasAlAnular(descuento: Descuento, tratamientos: TratamientosDeCondonacion): (string | null)[] {
  const movimiento = descuento.movimientoId ? 'El anticipo salió del banco: también se anula su movimiento.' : null;
  const perdon = lineaDelPerdon(descuento, 'anular', tratamientos);
  const deUnRetiro = descuento.formaDePago === 'efectivo_de_retiro' && !descuento.movimientoId;
  if (deUnRetiro) return [DE_UN_RETIRO, perdon];
  return [perdon ? SOLO_SIN_DESCONTAR : LINEA_DE_ANULAR, perdon, movimiento];
}

const LINEA_DE_SEGUNDA_PERSONA =
  'Si la persona tiene otra orden o dinero retenido, no se hace de inmediato: queda solicitado, lo autoriza otra persona y mientras tanto sigue vigente.';

type OpcionesDelResumen = { tratamientos?: TratamientosDeCondonacion } & Partial<Eleccion>;

/** Sin la casilla de error de registro: lo descontado, el saldo y el movimiento. */
function lineasDeLaAccion(descuento: Descuento, accion: AccionDeCierre, opciones: OpcionesDelResumen) {
  const { tratamientos = TRATAMIENTOS_POR_OMISION, causa = null, ...resto } = opciones;
  if (accion === 'anular') {
    return lineasSinPerdonar(descuento, { causa, ...resto }) ?? lineasAlAnular(descuento, tratamientos);
  }
  const sinPerdon = camposDeLaClase(descuento.clase).esEmbargo ? SIN_PERDON_DE_EMBARGO : SIN_PERDON;
  return [...sinPerdon, lineaDelPerdon(descuento, accion, tratamientos)];
}

/** Lo que se le explica a quien va a terminar o anular: qué pasa con lo ya descontado y con el saldo. */
export function resumenDelCierre(
  descuento: Descuento,
  accion: AccionDeCierre,
  opciones: OpcionesDelResumen = {},
): string[] {
  const { esEmbargo } = camposDeLaClase(descuento.clase);
  if (esEmbargo && accion === 'terminar' && opciones.porErrorDeRegistro) return [...POR_ERROR_DE_REGISTRO];
  const lineas = lineasDeLaAccion(descuento, accion, opciones);
  const todas = esEmbargo ? [...lineas, LINEA_DE_SEGUNDA_PERSONA] : lineas;
  return todas.filter((linea) => linea !== null);
}
