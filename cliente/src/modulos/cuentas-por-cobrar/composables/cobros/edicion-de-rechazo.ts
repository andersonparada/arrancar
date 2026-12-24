import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type {
  CobroConDetalle,
  DevolucionDelRechazo,
  MedioDeCobro,
  SolicitudDeRechazo,
} from '../../servicios/tipos-de-cobros';

export const MAXIMO_DEL_MOTIVO_DE_RECHAZO = 300;

/** Lo que se escribe en la ventana «El banco rechazó el cheque». */
export interface EdicionDeRechazo {
  motivo: string;
  fecha: string;
  /** Si el banco debitó el cheque, cuando el sistema no lo puede saber; vacío es «sin responder». */
  debito: 'si' | 'no' | '';
  cuentaBancariaId: string | null;
  /** Si el cheque de un turno abierto ya salió de la caja; vacío es «sin responder». */
  yaSalioDeLaCaja: 'si' | 'no' | '';
}

export const edicionDeRechazoVacia = (hoy: string): EdicionDeRechazo => ({
  motivo: '',
  fecha: hoy,
  debito: '',
  cuentaBancariaId: null,
  yaSalioDeLaCaja: '',
});

/** Lo que se sabe del cobro y de la empresa para pedir y explicar el rechazo. */
export interface SituacionDelRechazo {
  cobro: Pick<CobroConDetalle, 'forma' | 'medio' | 'estado' | 'movimientoId' | 'fecha'>;
  bancosActivo: boolean;
  /** El cheque puede seguir en la caja de un turno abierto y el servidor pide que se diga si ya salió. */
  preguntaPorLaCaja?: boolean;
  /** En cuántos recibos salió este mismo cheque, según el servidor. */
  recibosDelCheque?: number;
  /** Lo ya devuelto de ese cheque y lo que se le quedará debiendo al cliente. */
  devuelto?: { devoluciones: DevolucionDelRechazo[]; deudaDespues: string };
}

export const MENSAJE_DEL_CHEQUE_EN_LA_CAJA =
  'Si ya lo depositó, registre primero el depósito del turno. Si el banco no se lo recibió, cierre el turno contándolo y después registre el rechazo.';

/** Solo un cobro vigente pagado con cheque se puede rechazar. */
export const esChequeVigente = (cobro: SituacionDelRechazo['cobro']): boolean =>
  cobro.medio === 'cheque' && cobro.estado === 'vigente';

/** Un cheque que no entró por un movimiento de Bancos (caja o directo) pide decir si el banco lo debitó. */
export const pideDondeSeDebito = ({ cobro, bancosActivo }: SituacionDelRechazo): boolean =>
  bancosActivo && cobro.movimientoId === null;

/** Por qué no se puede registrar; `null` si se puede. */
export function impedimentoDelRechazo({ cobro, bancosActivo }: SituacionDelRechazo): string | null {
  if (bancosActivo || cobro.movimientoId === null) return null;
  return 'Este cheque se depositó en una cuenta bancaria que ahora no está disponible. Pida a soporte que la active para registrar el rechazo.';
}

function errorDeLaFecha(fecha: string, minima: string, hoy: string): string | null {
  if (!fecha) return 'Escriba la fecha en que el banco lo rechazó.';
  if (fecha > hoy) return 'La fecha del rechazo no puede ser futura.';
  return fecha < minima ? `No puede ser anterior al cobro (${formatearFecha(minima)}).` : null;
}

function erroresDelDebito({ debito, cuentaBancariaId }: EdicionDeRechazo): Record<string, string> {
  if (!debito) return { debito: 'Indique si el banco le debitó el cheque.' };
  if (debito === 'si' && !cuentaBancariaId) return { cuentaBancariaId: 'Elija la cuenta donde el banco lo debitó.' };
  return {};
}

function errorDeLaCaja({ yaSalioDeLaCaja }: EdicionDeRechazo): Record<string, string> {
  if (yaSalioDeLaCaja === 'si') return {};
  if (yaSalioDeLaCaja === 'no') return { yaSalioDeLaCaja: MENSAJE_DEL_CHEQUE_EN_LA_CAJA };
  return { yaSalioDeLaCaja: 'Indique si el cheque ya salió de la caja.' };
}

/** Lo que falta corregir antes de enviar, por campo; el servidor revisa lo demás. */
export function erroresDeRechazo(
  edicion: EdicionDeRechazo,
  situacion: SituacionDelRechazo,
  hoy: string,
): Record<string, string> {
  const errores: Record<string, string> = {
    ...(pideDondeSeDebito(situacion) ? erroresDelDebito(edicion) : {}),
    ...(situacion.preguntaPorLaCaja ? errorDeLaCaja(edicion) : {}),
  };
  const motivo = edicion.motivo.trim();
  if (!motivo) errores.motivo = 'Escriba por qué lo rechazó el banco (p. ej. «Sin fondos»).';
  else if (motivo.length > MAXIMO_DEL_MOTIVO_DE_RECHAZO) errores.motivo = 'Resuma el motivo en 300 caracteres.';
  const fecha = errorDeLaFecha(edicion.fecha, situacion.cobro.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  return errores;
}

export function solicitudDeRechazo(edicion: EdicionDeRechazo, situacion: SituacionDelRechazo): SolicitudDeRechazo {
  const base: SolicitudDeRechazo = { motivo: edicion.motivo.trim(), fecha: edicion.fecha };
  if (situacion.preguntaPorLaCaja) base.yaSalioDeLaCaja = edicion.yaSalioDeLaCaja === 'si';
  if (!pideDondeSeDebito(situacion)) return base;
  if (edicion.debito === 'si') return { ...base, cuentaBancariaId: edicion.cuentaBancariaId! };
  return { ...base, sinDebitoEnElBanco: true };
}

type CobroPorResumir = Pick<CobroConDetalle, 'monto' | 'aplicado' | 'retenido' | 'saldoAFavor'>;

const fraseDeLosRecibos = (recibos: number): string =>
  `El cheque se repartió en ${recibos} recibos: se rechazan todos.`;

const hay = (monto: string): boolean => (aCentavos(monto) ?? 0) > 0;

/** Lo que pasa en el banco; `null` si la empresa no lleva cuentas bancarias y el cheque no entró por una. */
function fraseDelBanco(edicion: EdicionDeRechazo, situacion: SituacionDelRechazo): string | null {
  const debito = 'Se anota en el banco un débito «Cheque rechazado» por el total del cheque';
  if (situacion.cobro.movimientoId !== null) return `${debito}, en la misma cuenta donde se depositó.`;
  if (!situacion.bancosActivo) return null;
  if (edicion.debito === 'si') return `${debito}, en la cuenta que elija.`;
  return edicion.debito === '' ? 'En el banco pasará lo que indique abajo.' : 'No se anota nada en el banco.';
}

const fraseDeLaDevolucion = ({ numero, fecha, medio, monto }: DevolucionDelRechazo): string => {
  const comoSalio = (NOMBRES_DE_MEDIO[medio as MedioDeCobro] ?? medio).toLowerCase();
  return `De este cheque ya se devolvieron ${formatearMonto(monto)} (devolución ${numero} del ${formatearFecha(fecha)}, ${comoSalio}).`;
};

/** Con dinero ya devuelto, cuánto se le quedará debiendo y por qué. */
function frasesDeLoDevuelto({ devoluciones, deudaDespues }: NonNullable<SituacionDelRechazo['devuelto']>) {
  const devuelto = devoluciones.reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
  const cubierto = (aCentavos(deudaDespues) ?? 0) - devuelto;
  const delResto = cubierto > 0 ? `${formatearMonto(centavosATexto(cubierto))} de lo que cubrió y ` : '';
  return [
    ...devoluciones.map(fraseDeLaDevolucion),
    `El cliente quedará debiendo ${formatearMonto(deudaDespues)}: ${delResto}${formatearMonto(centavosATexto(devuelto))} de lo devuelto.`,
    'Si ese dinero no salió, anule primero la devolución.',
  ];
}

/** Lo que vuelve a deberse y lo que deja de estar a favor. */
function frasesDeLaDeuda(cobro: CobroPorResumir, { devuelto }: SituacionDelRechazo): string[] {
  if (devuelto?.devoluciones.length) return frasesDeLoDevuelto(devuelto);
  return hay(cobro.aplicado)
    ? [`Las facturas que cubrió vuelven a deber ${formatearMonto(cobro.aplicado)} de este recibo.`]
    : [];
}

/** Lo que sobró y no se ha devuelto; con varios recibos no se sabe de cuál salió lo devuelto y no se dice. */
function fraseDeLoQueEstabaAFavor(cobro: CobroPorResumir, situacion: SituacionDelRechazo): string[] {
  const devoluciones = situacion.devuelto?.devoluciones ?? [];
  if (devoluciones.length > 0 && (situacion.recibosDelCheque ?? 1) > 1) return [];
  const devuelto = devoluciones.reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
  const libre = centavosATexto(Math.max(0, (aCentavos(cobro.saldoAFavor) ?? 0) - devuelto));
  return hay(libre) ? [`Los ${formatearMonto(libre)} que quedaron a favor del cliente dejan de contar.`] : [];
}

/** Lo que va a pasar al confirmar, una frase por consecuencia. */
export function resumenDelRechazo(
  cobro: CobroPorResumir,
  edicion: EdicionDeRechazo,
  situacion: SituacionDelRechazo,
): string[] {
  const frases = [`El cobro de ${formatearMonto(cobro.monto)} queda «Rechazado». Esto no se puede deshacer.`];
  const recibos = situacion.recibosDelCheque ?? 1;
  if (recibos > 1) frases.push(fraseDeLosRecibos(recibos));
  frases.push(...frasesDeLaDeuda(cobro, situacion));
  if (hay(cobro.retenido))
    frases.push(
      `Las retenciones de ${formatearMonto(cobro.retenido)} se mantienen: el cliente debe solo el neto. Si no le va a retener, quítelas en esta ficha.`,
    );
  frases.push(...fraseDeLoQueEstabaAFavor(cobro, situacion));
  const banco = fraseDelBanco(edicion, situacion);
  return banco ? [...frases, banco] : frases;
}
