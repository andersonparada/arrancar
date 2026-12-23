import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CobroConDetalle, SolicitudDeRechazo } from '../../servicios/tipos-de-cobros';

export const MAXIMO_DEL_MOTIVO_DE_RECHAZO = 300;

/** Lo que se escribe en la ventana «El banco rechazó el cheque». */
export interface EdicionDeRechazo {
  motivo: string;
  fecha: string;
  /** Si el banco debitó el cheque, cuando el sistema no lo puede saber; vacío es «sin responder». */
  debito: 'si' | 'no' | '';
  cuentaBancariaId: string | null;
}

export const edicionDeRechazoVacia = (hoy: string): EdicionDeRechazo => ({
  motivo: '',
  fecha: hoy,
  debito: '',
  cuentaBancariaId: null,
});

/** Lo que se sabe del cobro y de la empresa para pedir y explicar el rechazo. */
export interface SituacionDelRechazo {
  cobro: Pick<CobroConDetalle, 'medio' | 'estado' | 'movimientoId' | 'fecha'>;
  bancosActivo: boolean;
}

/** Solo un cobro vigente pagado con cheque se puede rechazar. */
export const esChequeVigente = (cobro: SituacionDelRechazo['cobro']): boolean =>
  cobro.medio === 'cheque' && cobro.estado === 'vigente';

/** Un cheque que no entró por un movimiento de Bancos (caja o directo) pide decir si el banco lo debitó. */
export const pideDondeSeDebito = ({ cobro, bancosActivo }: SituacionDelRechazo): boolean =>
  bancosActivo && cobro.movimientoId === null;

/** Por qué no se puede registrar; `null` si se puede. */
export function impedimentoDelRechazo({ cobro, bancosActivo }: SituacionDelRechazo): string | null {
  if (bancosActivo || cobro.movimientoId === null) return null;
  return 'Este cheque entró por Bancos y el módulo Bancos está apagado. Enciéndalo para registrar el rechazo.';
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

/** Lo que falta corregir antes de enviar, por campo; el servidor revisa lo demás. */
export function erroresDeRechazo(
  edicion: EdicionDeRechazo,
  situacion: SituacionDelRechazo,
  hoy: string,
): Record<string, string> {
  const errores: Record<string, string> = pideDondeSeDebito(situacion) ? erroresDelDebito(edicion) : {};
  const motivo = edicion.motivo.trim();
  if (!motivo) errores.motivo = 'Escriba por qué lo rechazó el banco (p. ej. «Sin fondos»).';
  else if (motivo.length > MAXIMO_DEL_MOTIVO_DE_RECHAZO) errores.motivo = 'Resuma el motivo en 300 caracteres.';
  const fecha = errorDeLaFecha(edicion.fecha, situacion.cobro.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  return errores;
}

export function solicitudDeRechazo(edicion: EdicionDeRechazo, situacion: SituacionDelRechazo): SolicitudDeRechazo {
  const base = { motivo: edicion.motivo.trim(), fecha: edicion.fecha };
  if (!pideDondeSeDebito(situacion)) return base;
  if (edicion.debito === 'si') return { ...base, cuentaBancariaId: edicion.cuentaBancariaId! };
  return { ...base, sinDebitoEnElBanco: true };
}

type CobroPorResumir = Pick<CobroConDetalle, 'monto' | 'aplicado' | 'retenido' | 'saldoAFavor' | 'grupoDePagoId'>;

const hay = (monto: string): boolean => (aCentavos(monto) ?? 0) > 0;

function fraseDelBanco(edicion: EdicionDeRechazo, situacion: SituacionDelRechazo): string {
  const enBancos = 'Se anota en Bancos un débito «Cheque rechazado» por el total del cheque';
  if (situacion.cobro.movimientoId !== null) return `${enBancos}, en la misma cuenta donde se depositó.`;
  if (situacion.bancosActivo && edicion.debito === 'si') return `${enBancos}, en la cuenta que elija.`;
  if (situacion.bancosActivo && edicion.debito === '') return 'En Bancos pasará lo que indique abajo.';
  return 'No se anota nada en Bancos.';
}

/** Lo que va a pasar al confirmar, una frase por consecuencia. */
export function resumenDelRechazo(
  cobro: CobroPorResumir,
  edicion: EdicionDeRechazo,
  situacion: SituacionDelRechazo,
): string[] {
  const frases = [`El cobro de ${formatearMonto(cobro.monto)} queda «Rechazado». Esto no se puede deshacer.`];
  if (cobro.grupoDePagoId) frases.push('El cheque se repartió en dos recibos: se rechazan los dos.');
  if (hay(cobro.aplicado))
    frases.push(`Las facturas que cubrió vuelven a deber ${formatearMonto(cobro.aplicado)} de este recibo.`);
  if (hay(cobro.retenido))
    frases.push(`Las retenciones de ${formatearMonto(cobro.retenido)} se mantienen: el cliente debe solo el neto.`);
  if (hay(cobro.saldoAFavor))
    frases.push(`Los ${formatearMonto(cobro.saldoAFavor)} que quedaron a favor del cliente dejan de contar.`);
  return [...frases, fraseDelBanco(edicion, situacion)];
}
