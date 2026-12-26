import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { seEntregaEnMano, type EdicionDePago, type FormaDeEleccion } from './edicion-de-pago';
import { avisoAntesDeLaPlanilla, diaAntesDelRetiro, diaMuyAnterior } from './limite-de-entrega';

/** El día en que sale el dinero: el escrito; si no, hoy. */
const diaDelPago = ({ fecha, fechaDeEntrega }: EdicionDePago, hoy: string): string => fechaDeEntrega || fecha || hoy;

const PREGUNTA_POR_FORMA: Record<FormaDeEleccion, string> = {
  transferencia: 'se transfiere desde',
  cheques: 'se emite un cheque por persona de',
  retiro: 'se reparte del retiro',
  sin_banco: 'se paga en efectivo, lo entrega',
  guardado: 'sale del dinero guardado de las ventas y lo entrega',
};

/** En el efectivo entregado a mano o por un custodio también se puede deshacer persona por persona. */
const comoSeDeshace = (forma: FormaDeEleccion): string =>
  seEntregaEnMano(forma) || forma === 'retiro'
    ? 'si alguien no recibió su dinero, en la ficha del pago se usa «Deshacer entrega»; para deshacerlo todo, se anula el pago'
    : 'para deshacerlo, habrá que anular el pago';

/** Del dinero guardado no se promete: si ya se contó después de ese día, el servidor lo rechaza. */
const comoSigue = (forma: FormaDeEleccion, entrega: string): string =>
  forma === 'guardado'
    ? `Si el dinero guardado ya se contó después del ${formatearFecha(entrega)}, no se podrá registrar con esa fecha; si no,`
    : 'Puede pagar así:';

/** En mano se avisa también de hoy; por banco o de un retiro, solo de un día escrito. */
const seMideElDia = ({ forma, fecha }: EdicionDePago): boolean => seEntregaEnMano(forma) || !!fecha;

const queCosa = (forma: FormaDeEleccion): string => (seEntregaEnMano(forma) ? 'La entrega' : 'El pago');

/**
 * El día del pago (vacío es hoy) en un mes anterior al del último día de la planilla: el pago queda en un mes y el costo en
 * otro, y el contador debe saberlo antes de cerrar (PAGO-EFECTIVO). Al revés es una deuda normal al cierre.
 */
function avisoDeEntregaEnMesAnterior(edicion: EdicionDePago, ultimoDia: string, hoy: string): string | null {
  const entrega = edicion.fecha || hoy;
  if (!seMideElDia(edicion) || entrega.slice(0, 7) >= ultimoDia.slice(0, 7)) return null;
  const [mesDeEntrega, anio] = formatearMes(entrega).split(' ');
  const [mesDelCosto] = formatearMes(ultimoDia).split(' ');
  const sePuede = comoSigue(edicion.forma, entrega);
  return `${queCosa(edicion.forma)} queda en ${mesDeEntrega} de ${anio} y la planilla termina el ${formatearFecha(ultimoDia)}. ${sePuede} el pago se registra en ${mesDeEntrega} y el costo de la planilla, en ${mesDelCosto}. Avise a su contador.`;
}

/** La planilla que se paga, para medir el día del pago. */
export interface PeriodoQueSePaga {
  desde: string;
  hasta: string;
  /** La fecha del retiro elegido, si el pago sale de uno. */
  retiradoEl?: string;
}

/** Desde el inicio de la planilla: el cruce de mes o, en el mismo mes, un día escrito antes del fin. */
function avisoDesdeElInicio(edicion: EdicionDePago, ultimoDia: string, hoy: string): string | null {
  const cruceDeMes = avisoDeEntregaEnMesAnterior(edicion, ultimoDia, hoy);
  if (cruceDeMes) return cruceDeMes;
  if (!seEntregaEnMano(edicion.forma) || !edicion.fecha || edicion.fecha >= ultimoDia) return null;
  return `La fecha de entrega es anterior al último día de la planilla (${formatearFecha(ultimoDia)}). Revise que sea el día en que se entregó el dinero${edicion.forma === 'guardado' ? '; si el dinero guardado ya se contó después, no se podrá registrar con esa fecha.' : '; puede pagar así.'}`;
}

/**
 * Lo que se dice del día del pago: antes del inicio de la planilla, el rechazo que viene o el aviso de adelanto; desde el
 * inicio, lo de `avisoDesdeElInicio`.
 */
export function avisoDelDiaDePago(
  edicion: EdicionDePago,
  { desde, hasta, retiradoEl = '' }: PeriodoQueSePaga,
  hoy = fechaDeHoy(),
): string | null {
  const dia = diaDelPago(edicion, hoy);
  const rechazo = diaMuyAnterior(dia, desde) ?? diaAntesDelRetiro(dia, retiradoEl);
  return rechazo ?? avisoAntesDeLaPlanilla(dia, desde) ?? avisoDesdeElInicio(edicion, hasta, hoy);
}

function conFechaEscrita({ forma, fecha, fechaDeEntrega }: EdicionDePago): string {
  if (fechaDeEntrega && seEntregaEnMano(forma))
    return ` Se anota con fecha de hoy y queda escrito que se entregó el ${formatearFecha(fechaDeEntrega)}.`;
  if (!fecha || fecha === fechaDeHoy()) return '';
  return ` ${seEntregaEnMano(forma) ? 'Fecha de entrega' : 'Fecha del pago'}: ${formatearFecha(fecha)}.`;
}

/** Lo que la confirmación dice además de lo escrito. */
export interface DatosDelResumen {
  total: number | null;
  medio: string;
  /** Primer y último día de la planilla: con ellos se avisa el pago adelantado o que cae en un mes anterior. */
  primerDia?: string;
  ultimoDia: string;
  /** Quien va a pagar es quien aprobó la planilla: se le dice antes de confirmar. */
  laAprobo?: boolean;
}

/** Lo que se le cuenta al operador antes de confirmar: a cuántos, cuánto y de dónde sale; sin ver montos, sin cifra. */
export function resumenDelPago(edicion: EdicionDePago, datos: DatosDelResumen): string {
  const personas = edicion.recibos.length === 1 ? '1 recibo' : `${edicion.recibos.length} recibos`;
  const cifra = datos.total === null ? '' : ` por ${formatearMonto(centavosATexto(datos.total))}`;
  const medio = seEntregaEnMano(edicion.forma) ? edicion.pagador.trim() : datos.medio;
  const hoy = fechaDeHoy();
  const deLaFecha =
    avisoAntesDeLaPlanilla(diaDelPago(edicion, hoy), datos.primerDia ?? '') ??
    avisoDeEntregaEnMesAnterior(edicion, datos.ultimoDia, hoy);
  const aprobo = datos.laAprobo ? ' Atención: usted aprobó esta planilla y también la paga.' : '';
  return `Se van a pagar ${personas}${cifra}: ${PREGUNTA_POR_FORMA[edicion.forma]} ${medio}.${conFechaEscrita(edicion)} Quedará registrado a su nombre y ${comoSeDeshace(edicion.forma)}.${aprobo}${deLaFecha ? ` ${deLaFecha}` : ''}`;
}
