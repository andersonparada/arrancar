import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type {
  ConstanciaDeEntrega,
  DatosDeCheques,
  DatosDePagoSinBanco,
  DatosDeReparto,
  DatosDeTransferencia,
} from '../../servicios/pagos.tipos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { diaAntesDelRetiro, diaMuyAnterior } from './limite-de-entrega';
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

/** Cómo se llama el día del pago en cada forma. */
export const ETIQUETA_DE_LA_FECHA: Record<FormaDeEleccion, string> = {
  transferencia: 'Fecha de la transferencia',
  cheques: 'Fecha de los cheques',
  retiro: 'Fecha del pago',
  sin_banco: 'Fecha de entrega',
  guardado: 'Fecha de entrega',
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
  /** El día en que se pagó o se entregó; vacía es hoy. */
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

/**
 * Lo que falta o está mal antes de enviar, por campo; `primerDia` es el inicio de la planilla y `retiradoEl`, la fecha del
 * retiro elegido.
 */
export function problemasDelPago(edicion: EdicionDePago, primerDia = '', retiradoEl = ''): Record<string, string> {
  if (edicion.recibos.length === 0) return { recibos: 'Elija al menos un recibo para pagar.' };
  const deLaFecha = diaMuyAnterior(edicion.fecha, primerDia) ?? diaAntesDelRetiro(edicion.fecha, retiradoEl);
  const problemas = seEntregaEnMano(edicion.forma) ? problemasDeSinBanco(edicion) : problemasDelMedio(edicion);
  return { ...problemas, ...(deLaFecha ? { fecha: deLaFecha } : {}) };
}

function problemasDelMedio(edicion: EdicionDePago): Record<string, string> {
  const requisito = FALTA_POR_FORMA[edicion.forma];
  if (!requisito) return {};
  const [campo, llave, mensaje] = requisito;
  return edicion[campo] ? {} : { [llave]: mensaje };
}

const conFecha = ({ fecha }: EdicionDePago): { fecha?: string } => (fecha ? { fecha } : {});

export const datosDeTransferencia = (edicion: EdicionDePago, clave: string): DatosDeTransferencia => ({
  reciboIds: edicion.recibos,
  cuentaBancariaId: edicion.cuentaBancariaId,
  ...conFecha(edicion),
  ...(edicion.referencia.trim() ? { referencia: edicion.referencia.trim() } : {}),
  claveDeIdempotencia: clave,
});

export const datosDeCheques = (edicion: EdicionDePago, clave: string): DatosDeCheques => ({
  cheques: edicion.recibos.map((reciboId) => ({ reciboId, chequeraId: edicion.chequeraId })),
  ...conFecha(edicion),
  claveDeIdempotencia: clave,
});

export const datosDeReparto = (edicion: EdicionDePago, clave: string): DatosDeReparto => ({
  reciboIds: edicion.recibos,
  ...conFecha(edicion),
  claveDeIdempotencia: clave,
});

export const datosDePagoSinBanco = (edicion: EdicionDePago, clave: string): DatosDePagoSinBanco => ({
  recibos: edicion.recibos.map((reciboId) => ({
    reciboId,
    constancia: edicion.constancias[reciboId] as ConstanciaDeEntrega,
  })),
  pagador: edicion.pagador.trim(),
  ...conFecha(edicion),
  ...(edicion.fechaDeEntrega ? { fechaDeEntrega: edicion.fechaDeEntrega } : {}),
  ...(edicion.forma === 'guardado' ? { delDineroGuardado: true } : {}),
  claveDeIdempotencia: clave,
});

/** Una ayuda, no una regla: si lo que se reparte pasa de lo que queda del retiro, se dice antes de que el servidor lo rechace. */
export function avisoDeExcesoEnElRetiro(total: number | null, disponible: string | null): string | null {
  const queda = disponible === null ? null : aCentavos(disponible);
  if (total === null || queda === null || total <= queda) return null;
  return `Esto pasa de lo que queda por repartir del retiro (${formatearMonto(disponible ?? '0')}): quite personas o use otro retiro.`;
}
