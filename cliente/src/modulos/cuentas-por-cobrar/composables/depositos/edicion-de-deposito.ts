import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ReciboPendiente, SolicitudDeDeposito } from '../../servicios/tipos-de-depositos';
import {
  cuentasDelDeposito,
  type ContextoDelDeposito,
  type EleccionDelExceso,
  type EleccionDelResto,
} from './cuentas-del-deposito';

/** Lo que el usuario escribe al depositar efectivo. Los montos son texto: el servidor valida y avisa por campo. */
export interface EdicionDeDeposito {
  /** Los recibos pendientes que se marcaron. */
  cobroIds: string[];
  cuentaBancariaId: string | null;
  /** Vacío significa hoy. */
  fecha: string;
  /** Dinero guardado sin recibo pendiente que también se deposita; vacío es nada. Nunca negativo. */
  montoSinRecibo: string;
  motivoDeExceso: string;
  /** Vacío significa «lo mismo que suman los recibos y lo sin recibo, menos lo que ya se usó». */
  montoDepositado: string;
  /** Qué pasa con lo que falta para el total cuando se deposita menos. */
  eleccionDelResto: EleccionDelResto;
  eleccionDelExceso: EleccionDelExceso;
  /** Lo que el depósito que se corrige ya no llevaba de sus recibos, en centavos (cero o negativo). */
  yaNoIbaCentavos: number;
  motivoDeDiferencia: string;
  referencia: string;
  /** Solo al corregir un depósito. */
  motivoDeCorreccion: string;
}

export const edicionInicialDeDeposito = (): EdicionDeDeposito => ({
  cobroIds: [],
  cuentaBancariaId: null,
  fecha: '',
  montoSinRecibo: '',
  motivoDeExceso: '',
  montoDepositado: '',
  eleccionDelResto: 'sigue_guardado',
  eleccionDelExceso: 'recibos_completos',
  yaNoIbaCentavos: 0,
  motivoDeDiferencia: '',
  referencia: '',
  motivoDeCorreccion: '',
});

/** Lo que suman los recibos marcados, en centavos. */
export function totalMarcado(recibos: readonly ReciboPendiente[], cobroIds: readonly string[]): number {
  return recibos
    .filter(({ cobroId }) => cobroIds.includes(cobroId))
    .reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
}

/** Lo que las cuentas necesitan saber de los recibos pendientes según los que se marcaron. */
export function contextoDelDeposito(
  recibos: readonly ReciboPendiente[],
  cobroIds: readonly string[],
  topeCentavos: number | null,
): ContextoDelDeposito {
  const marcadoCentavos = totalMarcado(recibos, cobroIds);
  const pendiente = totalMarcado(
    recibos,
    recibos.map(({ cobroId }) => cobroId),
  );
  return { marcadoCentavos, topeCentavos, sinMarcarCentavos: pendiente - marcadoCentavos };
}

/** Lo que falta o sobra escribir, por campo (el servidor repite estas reglas). */
export function erroresDelDeposito(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito): Record<string, string> {
  const errores: Record<string, string> = {};
  const cuentas = cuentasDelDeposito(edicion, contexto);
  if (cuentas.sinReciboMalEscrito) errores.montoSinRecibo = 'Escriba el monto con hasta dos decimales.';
  else if (cuentas.faltanRecibos) errores.cobroIds = 'Marque los recibos de donde sale el dinero.';
  else if (cuentas.totalCentavos <= 0 && cuentas.depositadoCentavos !== 0) {
    errores.cobroIds = 'Marque un recibo o escriba cuánto deposita sin recibo.';
  }
  if (cuentas.excesoCentavos > 0 && !edicion.motivoDeExceso.trim()) {
    errores.motivoDeExceso = 'Escriba por qué se deposita más de lo que había guardado.';
  }
  if (edicion.cuentaBancariaId === null) errores.cuentaBancariaId = 'Elija la cuenta donde se depositó.';
  return { ...errores, ...erroresDeLoDepositado(edicion, cuentas) };
}

function erroresDeLoDepositado(
  edicion: EdicionDeDeposito,
  { depositadoCentavos, diferenciaCentavos }: ReturnType<typeof cuentasDelDeposito>,
): Record<string, string> {
  if (depositadoCentavos === null) return { montoDepositado: 'Escriba el monto con hasta dos decimales.' };
  if (edicion.montoDepositado.trim() !== '' && depositadoCentavos <= 0) {
    return { montoDepositado: 'Lo depositado debe ser mayor que cero.' };
  }
  if (diferenciaCentavos !== 0 && edicion.motivoDeDiferencia.trim() === '') {
    return { motivoDeDiferencia: 'Explique por qué lo depositado no es el total.' };
  }
  return {};
}

/** La solicitud al servidor; el motivo solo viaja si hay diferencia. */
export function solicitudDeDeposito(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito): SolicitudDeDeposito {
  const cuentas = cuentasDelDeposito(edicion, contexto);
  const solicitud: SolicitudDeDeposito = {
    cuentaBancariaId: edicion.cuentaBancariaId!,
    cobroIds: edicion.cobroIds,
    montoDepositado: centavosATexto(cuentas.depositadoCentavos ?? cuentas.totalCentavos),
  };
  if (cuentas.sinReciboCentavos) solicitud.montoSinRecibo = centavosATexto(cuentas.sinReciboCentavos);
  const conDiferencia = cuentas.diferenciaCentavos !== 0;
  return { ...solicitud, ...textosDeLaSolicitud(edicion, conDiferencia) };
}

function textosDeLaSolicitud(edicion: EdicionDeDeposito, conDiferencia: boolean): Partial<SolicitudDeDeposito> {
  const textos = {
    motivoDeExceso: textoONulo(edicion.motivoDeExceso),
    fecha: edicion.fecha || null,
    referencia: textoONulo(edicion.referencia),
    motivoDeDiferencia: conDiferencia ? textoONulo(edicion.motivoDeDiferencia) : null,
  };
  return Object.fromEntries(Object.entries(textos).filter(([, valor]) => valor));
}

/** Marca el recibo si no estaba marcado y lo quita si lo estaba. */
export function alternarRecibo(cobroIds: readonly string[], cobroId: string): string[] {
  return cobroIds.includes(cobroId) ? cobroIds.filter((id) => id !== cobroId) : [...cobroIds, cobroId];
}

/** Marca todos los recibos; si ya estaban todos marcados, los quita. */
export function marcarOQuitarTodos(cobroIds: readonly string[], recibos: readonly ReciboPendiente[]): string[] {
  return cobroIds.length === recibos.length ? [] : recibos.map(({ cobroId }) => cobroId);
}
