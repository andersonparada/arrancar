import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type {
  ConstanciaDeEntrega,
  DatosDeCheques,
  DatosDePagoSinBanco,
  DatosDeReparto,
  DatosDeTransferencia,
} from '../../servicios/pagos.tipos';
import { formatearFecha, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { avisoAntesDeLaPlanilla, diaMuyAnterior } from './limite-de-entrega';
import { NOMBRE_DE_LO_GUARDADO } from './nombre-de-lo-guardado';

/** Cómo se va a pagar: lo que el operador elige, no lo que el servidor guarda. */
export type FormaDeEleccion = 'transferencia' | 'cheques' | 'retiro' | 'sin_banco' | 'guardado';

export const NOMBRES_DE_ELECCION: Record<FormaDeEleccion, string> = {
  transferencia: 'Transferencia',
  cheques: 'Cheques',
  retiro: 'Efectivo de un retiro',
  sin_banco: 'Efectivo',
  guardado: NOMBRE_DE_LO_GUARDADO,
};

/** Las formas en que alguien entrega billetes: piden quién paga y la constancia de cada persona. */
export const seEntregaEnMano = (forma: FormaDeEleccion): boolean => forma === 'sin_banco' || forma === 'guardado';

/** Lo que se escribe en la pantalla de pagar. */
export interface EdicionDePago {
  forma: FormaDeEleccion;
  recibos: string[];
  cuentaBancariaId: string;
  chequeraId: string;
  retiroId: string;
  referencia: string;
  pagador: string;
  /** «Fecha de entrega», solo en las dos formas en efectivo; vacía es hoy. */
  fecha: string;
  /** Con la fecha vacía (hoy): el día en que de verdad se entregó, tras un rechazo que lo permite. */
  fechaDeEntrega?: string;
  /** Solo en el efectivo sin banco: la constancia de cada recibo. */
  constancias: Record<string, ConstanciaDeEntrega | ''>;
}

/**
 * Las formas que se ofrecen: con Bancos activo, las tres de Bancos; sin Bancos, el efectivo sin banco. El dinero
 * guardado de las ventas, con Bancos o sin él, va al final y solo si quien paga puede usarlo.
 */
export function formasDisponibles(bancosActivo: boolean, conLoGuardado = false): FormaDeEleccion[] {
  const propias: FormaDeEleccion[] = bancosActivo ? ['transferencia', 'cheques', 'retiro'] : ['sin_banco'];
  return conLoGuardado ? [...propias, 'guardado'] : propias;
}

export function edicionDePagoVacia(forma: FormaDeEleccion, recibos: string[]): EdicionDePago {
  return {
    forma,
    recibos,
    cuentaBancariaId: '',
    chequeraId: '',
    retiroId: '',
    referencia: '',
    pagador: '',
    fecha: '',
    constancias: {},
  };
}

const FALTA_POR_FORMA: Partial<Record<FormaDeEleccion, [keyof EdicionDePago, string, string]>> = {
  transferencia: ['cuentaBancariaId', 'cuentaBancariaId', 'Elija la cuenta de la que sale el dinero.'],
  cheques: ['chequeraId', 'chequeraId', 'Elija la chequera de la que salen los cheques.'],
  retiro: ['retiroId', 'retiroId', 'Elija el retiro del que sale el efectivo.'],
};

function problemasDeSinBanco(edicion: EdicionDePago): Record<string, string> {
  const problemas: Record<string, string> = {};
  const largo = edicion.pagador.trim().length;
  if (largo < 3 || largo > 150) problemas.pagador = 'Escriba quién paga el efectivo (de 3 a 150 letras).';
  const sin = edicion.recibos.filter((id) => !edicion.constancias[id]).length;
  if (sin > 0) {
    problemas.constancias = `Falta indicar si ${sin === 1 ? 'una persona firmó o puso huella' : `${sin} personas firmaron o pusieron huella`}.`;
  }
  return problemas;
}

/** El día en que sale el dinero: el escrito en las formas en efectivo; en las demás, hoy. */
const diaDelPago = ({ forma, fecha, fechaDeEntrega }: EdicionDePago, hoy: string): string =>
  (seEntregaEnMano(forma) && (fechaDeEntrega || fecha)) || hoy;

/** Lo que falta o está mal antes de enviar, por campo; `primerDia` es el inicio de la planilla. */
export function problemasDelPago(edicion: EdicionDePago, primerDia = ''): Record<string, string> {
  if (edicion.recibos.length === 0) return { recibos: 'Elija al menos un recibo para pagar.' };
  if (seEntregaEnMano(edicion.forma)) {
    const lejano = diaMuyAnterior(edicion.fecha, primerDia);
    return { ...problemasDeSinBanco(edicion), ...(lejano ? { fecha: lejano } : {}) };
  }
  const requisito = FALTA_POR_FORMA[edicion.forma];
  if (!requisito) return {};
  const [campo, llave, mensaje] = requisito;
  return edicion[campo] ? {} : { [llave]: mensaje };
}

export const datosDeTransferencia = (edicion: EdicionDePago, clave: string): DatosDeTransferencia => ({
  reciboIds: edicion.recibos,
  cuentaBancariaId: edicion.cuentaBancariaId,
  ...(edicion.referencia.trim() ? { referencia: edicion.referencia.trim() } : {}),
  claveDeIdempotencia: clave,
});

export const datosDeCheques = (edicion: EdicionDePago, clave: string): DatosDeCheques => ({
  cheques: edicion.recibos.map((reciboId) => ({ reciboId, chequeraId: edicion.chequeraId })),
  claveDeIdempotencia: clave,
});

export const datosDeReparto = (edicion: EdicionDePago, clave: string): DatosDeReparto => ({
  reciboIds: edicion.recibos,
  claveDeIdempotencia: clave,
});

export const datosDePagoSinBanco = (edicion: EdicionDePago, clave: string): DatosDePagoSinBanco => ({
  recibos: edicion.recibos.map((reciboId) => ({
    reciboId,
    constancia: edicion.constancias[reciboId] as ConstanciaDeEntrega,
  })),
  pagador: edicion.pagador.trim(),
  ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
  ...(edicion.fechaDeEntrega ? { fechaDeEntrega: edicion.fechaDeEntrega } : {}),
  ...(edicion.forma === 'guardado' ? { delDineroGuardado: true } : {}),
  claveDeIdempotencia: clave,
});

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

/**
 * La entrega (vacía es hoy) en un mes anterior al del último día de la planilla: el pago queda en un mes y el costo en
 * otro, y el contador debe saberlo antes de cerrar (PAGO-EFECTIVO). Al revés es una deuda normal al cierre.
 */
function avisoDeEntregaEnMesAnterior(edicion: EdicionDePago, ultimoDia: string, hoy: string): string | null {
  const entrega = edicion.fecha || hoy;
  if (!seEntregaEnMano(edicion.forma) || entrega.slice(0, 7) >= ultimoDia.slice(0, 7)) return null;
  const [mesDeEntrega, anio] = formatearMes(entrega).split(' ');
  const [mesDelCosto] = formatearMes(ultimoDia).split(' ');
  const sePuede = comoSigue(edicion.forma, entrega);
  return `La entrega queda en ${mesDeEntrega} de ${anio} y la planilla termina el ${formatearFecha(ultimoDia)}. ${sePuede} el pago se registra en ${mesDeEntrega} y el costo de la planilla, en ${mesDelCosto}. Avise a su contador.`;
}

/** La planilla que se paga, para medir el día del pago. */
export interface PeriodoQueSePaga {
  desde: string;
  hasta: string;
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
  { desde, hasta }: PeriodoQueSePaga,
  hoy = fechaDeHoy(),
): string | null {
  const dia = diaDelPago(edicion, hoy);
  return diaMuyAnterior(dia, desde) ?? avisoAntesDeLaPlanilla(dia, desde) ?? avisoDesdeElInicio(edicion, hasta, hoy);
}

function conFechaDeEntrega({ forma, fecha, fechaDeEntrega }: EdicionDePago): string {
  if (!seEntregaEnMano(forma)) return '';
  if (fechaDeEntrega)
    return ` Se anota con fecha de hoy y queda escrito que se entregó el ${formatearFecha(fechaDeEntrega)}.`;
  return fecha && fecha !== fechaDeHoy() ? ` Fecha de entrega: ${formatearFecha(fecha)}.` : '';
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
  return `Se van a pagar ${personas}${cifra}: ${PREGUNTA_POR_FORMA[edicion.forma]} ${medio}.${conFechaDeEntrega(edicion)} Quedará registrado a su nombre y ${comoSeDeshace(edicion.forma)}.${aprobo}${deLaFecha ? ` ${deLaFecha}` : ''}`;
}

/** Una ayuda, no una regla: si lo que se reparte pasa de lo que queda del retiro, se dice antes de que el servidor lo rechace. */
export function avisoDeExcesoEnElRetiro(total: number | null, disponible: string | null): string | null {
  const queda = disponible === null ? null : aCentavos(disponible);
  if (total === null || queda === null || total <= queda) return null;
  return `Esto pasa de lo que queda por repartir del retiro (${formatearMonto(disponible ?? '0')}): quite personas o use otro retiro.`;
}
