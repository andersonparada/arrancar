import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { AccionDeCierre, CausaDeAnulacion } from './cierre-de-descuento';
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
const lineasPorError = ({ subtipoDeDeuda }: Descuento): string[] => [
  'No se le perdona nada: la deuda queda como si no se hubiera registrado. Hacen falta los permisos de anular y de condonar.',
  subtipoDeDeuda === 'danos'
    ? 'Contabilidad reversa las partidas de la deuda con la fecha de hoy.'
    : 'Si ya registró la salida del dinero o la venta contra esta cuenta, revísela con su contador.',
];

const LINEA_DE_ANULAR =
  'Se anula como si no se hubiera registrado. Solo se puede si ninguna planilla aprobada lo descontó; si ya descontó, termínelo.';

const SIN_PERDON = ['Deja de descontarse desde la próxima planilla. Lo ya descontado se queda como está.'];

/** En una deuda con el patrono, anular por error (o sin haber elegido) no habla de perdonar. */
function lineasSinPerdonar(descuento: Descuento, causa: CausaDeAnulacion | null): string[] | null {
  if (descuento.clase !== 'deuda_con_el_patrono' || causa === 'condonacion') return null;
  if (causa === null) return [LINEA_DE_ANULAR, 'Elija si se registró por error o si se le perdona al trabajador.'];
  return [LINEA_DE_ANULAR, ...lineasPorError(descuento)];
}

const saleDeBancos = ({ formaDePago }: Descuento): boolean =>
  formaDePago !== null && formaDePago !== 'efectivo_sin_banco';

function lineasAlAnular(descuento: Descuento, tratamientos: TratamientosDeCondonacion): (string | null)[] {
  const movimiento = saleDeBancos(descuento)
    ? 'El anticipo salió de Bancos: Bancos anulará también su movimiento.'
    : null;
  return [LINEA_DE_ANULAR, lineaDelPerdon(descuento, 'anular', tratamientos), movimiento];
}

/** Lo que se le explica a quien va a terminar o anular: qué pasa con lo ya descontado y con el saldo. */
export function resumenDelCierre(
  descuento: Descuento,
  accion: AccionDeCierre,
  opciones: { tratamientos?: TratamientosDeCondonacion; causa?: CausaDeAnulacion | null } = {},
): string[] {
  const { tratamientos = TRATAMIENTOS_POR_OMISION, causa = null } = opciones;
  const lineas =
    accion === 'terminar'
      ? [...SIN_PERDON, lineaDelPerdon(descuento, accion, tratamientos)]
      : (lineasSinPerdonar(descuento, causa) ?? lineasAlAnular(descuento, tratamientos));
  return lineas.filter((linea) => linea !== null);
}
