/**
 * Las cuentas de la ventana del depósito (depositar menos de lo guardado): el recibo se marca entero y lo que no se
 * lleva viaja como dinero sin recibo en negativo. La persona nunca ve ni escribe un negativo.
 */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { EdicionDeDeposito } from './edicion-de-deposito';

export type EleccionDelResto = 'sigue_guardado' | 'falta';

export interface ContextoDelDeposito {
  /** Lo que suman los recibos marcados. */
  marcadoCentavos: number;
  /** Lo que se puede llevar sin recibo; negativo si parte de los recibos ya se usó; `null` si no se pudo saber. */
  topeCentavos: number | null;
}

export interface CuentasDelDeposito {
  marcadoCentavos: number;
  /** Lo que se manda como dinero sin recibo; puede ser negativo. */
  sinReciboCentavos: number;
  /** Los recibos más lo sin recibo. */
  totalCentavos: number;
  /** `null` si el monto escrito no sirve. */
  depositadoCentavos: number | null;
  /** Depositado menos el total: negativo es un faltante. */
  diferenciaCentavos: number;
  /** Se deposita menos de lo que hay: se pregunta qué pasa con el resto. */
  preguntaPorElResto: boolean;
  /** De los recibos marcados, lo que no va en este depósito. */
  noVaCentavos: number;
  /** Lo sin recibo que pasa de lo que hay hoy. */
  sobreElTopeCentavos: number;
  /** Parte del dinero ya se usó y no hay recibos marcados de donde sacar el resto. */
  faltanRecibos: boolean;
  sinReciboMalEscrito: boolean;
}

/** Lo que ya se usó de los recibos pendientes: el tope negativo del servidor. */
export const yaUsadoCentavos = (topeCentavos: number | null): number => Math.max(0, -(topeCentavos ?? 0));

function loEscrito({ montoSinRecibo, montoDepositado }: EdicionDeDeposito) {
  const texto = montoSinRecibo.trim();
  // Aquí nunca se escribe un negativo.
  const sinRecibo = texto === '' ? 0 : texto.startsWith('-') ? null : aCentavos(texto);
  const depositado = montoDepositado.trim();
  return { sinRecibo, depositado: depositado === '' ? undefined : aCentavos(depositado) };
}

/** Lo que viaja sin recibo y lo que se le pregunta a la persona según lo que escribió depositar. */
function repartoDeLoDepositado(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito) {
  const escrito = loEscrito(edicion);
  const deHoy = (escrito.sinRecibo ?? 0) - yaUsadoCentavos(contexto.topeCentavos);
  const completo = contexto.marcadoCentavos + deHoy;
  const depositado = escrito.depositado ?? 0;
  const menos = depositado > 0 && depositado < completo;
  const falta = edicion.eleccionDelResto === 'falta';
  const enviado =
    menos && !falta ? depositado - contexto.marcadoCentavos : deHoy + (falta ? edicion.yaNoIbaCentavos : 0);
  return { escrito, menos, enviado };
}

export function cuentasDelDeposito(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito): CuentasDelDeposito {
  const { marcadoCentavos, topeCentavos } = contexto;
  const { escrito, menos, enviado } = repartoDeLoDepositado(edicion, contexto);
  const total = marcadoCentavos + enviado;
  const depositado = escrito.depositado === undefined ? total : escrito.depositado;
  return {
    marcadoCentavos,
    sinReciboCentavos: enviado,
    totalCentavos: total,
    depositadoCentavos: depositado,
    diferenciaCentavos: depositado === null ? 0 : depositado - total,
    preguntaPorElResto: menos,
    noVaCentavos: marcadoCentavos > 0 ? Math.max(0, -enviado) : 0,
    sobreElTopeCentavos: topeCentavos === null ? 0 : Math.max(0, enviado - Math.max(0, topeCentavos)),
    faltanRecibos: marcadoCentavos === 0 && yaUsadoCentavos(topeCentavos) > 0,
    sinReciboMalEscrito: escrito.sinRecibo === null,
  };
}
