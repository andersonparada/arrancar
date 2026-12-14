import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ChequeDeApertura, NotaParaLigar, ParaPagar } from '../../servicios/tipos-de-pagos';
import { montoDeCentavos } from './errores-del-pago';
import {
  diferenciasMarcadas,
  esFormaDeApertura,
  fechaFijaDeApertura,
  lineasDelPago,
  retencionDelPago,
  totalDelPago,
  type EdicionDePago,
  type LineaDelPago,
} from './edicion-de-pago';
import { type CasoDeMoneda } from './moneda-del-pago';
import { esPosfechado, fechaMinimaDelPago } from './fechas-del-pago';

const CUANTOS = (cantidad: number, uno: string, varios: string): string =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;

const conNumero = (documento: { numero: number | null } | null): string =>
  documento?.numero ? ` ${documento.numero}` : '';

type ConQue = (nota: NotaParaLigar | null, cheque: ChequeDeApertura | null) => string;

const SIN_MOVER = 'que ya está en Bancos (sin mover dinero otra vez)';
const CON_QUE_SE_PAGA: Record<EdicionDePago['forma'], ConQue> = {
  cheque: () => 'Se emitirá un cheque en Bancos',
  nota_de_debito: () => 'Se registrará una nota de débito en Bancos',
  tarjeta: () => 'Se registrará un cargo en la tarjeta de crédito, en Bancos',
  nota_ligada: (nota) => `Se aplicará la nota de débito${conNumero(nota)} ${SIN_MOVER}`,
  cheque_de_apertura: (_nota, cheque) => `Se ligará el cheque de apertura${conNumero(cheque)} ${SIN_MOVER}`,
  cuenta_de_apertura: () => 'Se darán por pagados saldos iniciales sin mover dinero',
};

/** Con qué se paga, en palabras: «un cheque de la chequera…», «una nota de débito…», etc. */
const conQueSePaga = (edicion: EdicionDePago, nota: NotaParaLigar | null, cheque: ChequeDeApertura | null): string =>
  CON_QUE_SE_PAGA[edicion.forma](nota, cheque);

export interface ContextoDelResumen {
  datos: ParaPagar;
  nota: NotaParaLigar | null;
  /** El posfechado de apertura elegido, si la forma es «Cheque de apertura». */
  cheque?: ChequeDeApertura | null;
  hoy: string;
  /** Cómo se cruzan las monedas y lo que el pago equivale en la otra; solo informa en el resumen. */
  moneda?: { codigo: string | null; caso: CasoDeMoneda | null; equivalente: string | null };
}

/** La fecha del pago según la forma: la del cheque de apertura, la fija de la apertura o la que se escribió. */
function fechaDelPagoElegido(edicion: EdicionDePago, datos: ParaPagar, cheque: ChequeDeApertura | null): string {
  if (edicion.forma === 'cheque_de_apertura') return cheque?.fecha ?? '';
  return fechaFijaDeApertura(edicion, datos) || edicion.fecha;
}

/** Lo que va a pasar al confirmar: con qué, a nombre de quién, cuánto, a qué documentos y con qué fecha. */
export function resumenDelPago(
  edicion: EdicionDePago,
  { datos, nota, cheque = null, hoy, moneda }: ContextoDelResumen,
): string {
  const lineas = lineasDelPago(edicion, datos);
  const elegida = fechaDelPagoElegido(edicion, datos, cheque);
  const fecha = elegida || fechaMinimaDelPago(lineas, datos)?.fecha || hoy;
  const contrasenas = new Set(lineas.map(({ cargo }) => cargo.contrasenaId));
  const partes = [
    `${frasePrincipal(edicion, { nota, cheque, moneda, lineas })}, fecha ${formatearFecha(fecha)}.`,
    ...liquidaEnLaDeuda(lineas, moneda),
    `Pagará ${CUANTOS(lineas.length, 'documento', 'documentos')} de ${CUANTOS(contrasenas.size, 'contraseña', 'contraseñas')}.`,
    ...textoDelCambio(edicion, moneda),
    ...lineasOpcionales(edicion, datos, { lineas, codigo: moneda?.codigo ?? undefined }),
  ];
  return [...partes, ...avisoDePosfechado(edicion, elegida, hoy)].join('\n');
}

interface PiezasDeLaFrase {
  nota: NotaParaLigar | null;
  cheque: ChequeDeApertura | null;
  moneda: ContextoDelResumen['moneda'];
  lineas: readonly LineaDelPago[];
}

const cruzaMonedas = (moneda: ContextoDelResumen['moneda']): boolean =>
  moneda?.caso === 'deuda_extranjera' || moneda?.caso === 'cuenta_extranjera';

/**
 * «Se emitirá un cheque… por X»: X es lo que sale de la cuenta, en la moneda de la cuenta (el equivalente al tipo acordado
 * si el pago cruza monedas; sin equivalente todavía no se dice una cifra que sería de otra moneda).
 */
function frasePrincipal(edicion: EdicionDePago, { nota, cheque, moneda, lineas }: PiezasDeLaFrase): string {
  const con = conQueSePaga(edicion, nota, cheque);
  if (!cruzaMonedas(moneda)) return `${con} por ${montoDeCentavos(totalDelPago(lineas), moneda?.codigo ?? undefined)}`;
  return moneda?.equivalente ? `${con} por ${moneda.equivalente}` : con;
}

/** Cuando el pago cruza monedas: cuánto de la deuda se liquida, en la moneda de la deuda. */
const liquidaEnLaDeuda = (lineas: readonly LineaDelPago[], moneda: ContextoDelResumen['moneda']): string[] =>
  cruzaMonedas(moneda)
    ? [`Liquida ${montoDeCentavos(totalDelPago(lineas), moneda?.codigo ?? undefined)} de la deuda.`]
    : [];

const avisoDePosfechado = (edicion: EdicionDePago, elegida: string, hoy: string): string[] =>
  esPosfechado(edicion.forma === 'cuenta_de_apertura' ? '' : elegida, hoy)
    ? ['Es un pago posfechado: el documento queda comprometido hasta esa fecha.']
    : [];

/** Cuando el pago cruza monedas: el tipo acordado y lo que equivale, o que el tipo lo fija Bancos. */
function textoDelCambio(edicion: EdicionDePago, moneda: ContextoDelResumen['moneda']): string[] {
  if (!moneda?.caso) return [];
  if (moneda.caso === 'misma') {
    return moneda.codigo === 'GTQ' ? [] : ['El tipo de cambio lo fija Bancos con el movimiento de la cuenta.'];
  }
  return [`Tipo de cambio acordado: Q ${edicion.tipoDeCambio.trim()}.`];
}

/** Con tarjeta el cargo es el neto y el pago no descuenta retención aparte; la apertura tampoco; las demás, la que viene rebajada. */
function lineaDeRetencion(edicion: EdicionDePago, lineas: readonly LineaDelPago[], codigo?: string): string[] {
  if (edicion.forma === 'tarjeta') {
    return [
      `No descuenta retenciones aparte: el cargo en la tarjeta es el neto (${montoDeCentavos(totalDelPago(lineas), codigo)}). Si alguna retención es de IVA, la practica el emisor: corríjala en Libro de compras antes de registrar.`,
    ];
  }
  const retencion = esFormaDeApertura(edicion.forma) ? 0 : retencionDelPago(lineas);
  return retencion > 0
    ? [`Descuenta ${montoDeCentavos(retencion, codigo)} de retención, que ya viene rebajada del saldo.`]
    : [];
}

function lineasOpcionales(
  edicion: EdicionDePago,
  datos: ParaPagar,
  { lineas, codigo }: { lineas: readonly LineaDelPago[]; codigo?: string },
): string[] {
  const partes: string[] = [];
  if (edicion.forma === 'cheque' || edicion.forma === 'nota_de_debito') {
    partes.push(`Beneficiario: ${datos.beneficiario ?? ''} (el nombre del NIT del proveedor).`);
  }
  partes.push(...lineaDeRetencion(edicion, lineas, codigo));
  const saldadas = diferenciasMarcadas(edicion, datos);
  if (saldadas.length > 0) {
    partes.push(
      `Dará por saldada la diferencia de centavos de ${CUANTOS(saldadas.length, 'documento', 'documentos')}.`,
    );
  }
  return partes;
}

const TEXTOS_DEL_BOTON: Record<EdicionDePago['forma'], string> = {
  cheque: 'Registrar el cheque',
  nota_de_debito: 'Registrar el pago',
  tarjeta: 'Registrar el pago con tarjeta',
  nota_ligada: 'Aplicar la nota',
  cuenta_de_apertura: 'Dar por pagado',
  cheque_de_apertura: 'Ligar el cheque',
};

export const textoDelBoton = (forma: EdicionDePago['forma']): string => TEXTOS_DEL_BOTON[forma];
