/**
 * Las cuentas de la ventana del depósito (depositar menos de lo guardado): el recibo se marca entero y lo que no se
 * lleva viaja como dinero sin recibo en negativo. La persona nunca ve ni escribe un negativo.
 */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { EdicionDeDeposito } from './edicion-de-deposito';

export type EleccionDelResto = 'sigue_guardado' | 'falta';

/** Con todos los recibos marcados y más dinero del que queda de ellos: qué es lo de más. */
export type EleccionDelExceso = 'recibos_completos' | 'sobra';

export interface ContextoDelDeposito {
  /** Lo que suman los recibos marcados. */
  marcadoCentavos: number;
  /** Lo que se puede llevar sin recibo; negativo si parte de los recibos ya se usó; `null` si no se pudo saber. */
  topeCentavos: number | null;
  /** Lo que suman los recibos pendientes que no se marcaron. */
  sinMarcarCentavos: number;
}

export interface CuentasDelDeposito {
  marcadoCentavos: number;
  /** Lo que se manda como dinero sin recibo; puede ser negativo. */
  sinReciboCentavos: number;
  /** Los recibos más lo sin recibo. */
  totalCentavos: number;
  /** `null` si el monto escrito no sirve. */
  depositadoCentavos: number | null;
  /** Se escribió cero o un negativo: no hay resto ni faltante que explicar. */
  montoNoPositivo: boolean;
  /** Depositado menos el total: negativo es un faltante. */
  diferenciaCentavos: number;
  /** Se deposita menos de lo que hay: se pregunta qué pasa con el resto. */
  preguntaPorElResto: boolean;
  /** Se deposita más de lo que queda de todos los recibos pendientes: puede ser sobrante. */
  preguntaPorElExceso: boolean;
  /** Lo que se deposita de más sobre lo guardado, si parte ya se usó; pide motivo. */
  excesoCentavos: number;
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

/** Lo que la persona escribió, contra lo que hoy queda de los recibos marcados más lo sin recibo. */
function loQueSeCompara(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito) {
  const escrito = loEscrito(edicion);
  const sinRecibo = escrito.sinRecibo ?? 0;
  const usado = yaUsadoCentavos(contexto.topeCentavos);
  const completo = contexto.marcadoCentavos + sinRecibo - usado;
  const depositado = escrito.depositado ?? 0;
  const menos = depositado > 0 && depositado < completo;
  const deMas = usado > 0 && contexto.marcadoCentavos > 0 && depositado > completo;
  const preguntaPorElExceso = deMas && contexto.sinMarcarCentavos === 0 && completo > 0;
  return { escrito, sinRecibo, depositado, deHoy: sinRecibo - usado, menos, deMas, preguntaPorElExceso };
}

/**
 * Lo que viaja sin recibo y lo que se le pregunta a la persona según lo que escribió depositar. Los recibos marcados
 * siempre se pueden depositar enteros: aunque parte ya se haya usado, solo es sobrante lo que pase de ellos más lo
 * escrito sin recibo, salvo que con todos marcados la persona diga que sobra.
 */
function repartoDeLoDepositado(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito) {
  const comparado = loQueSeCompara(edicion, contexto);
  const { depositado, sinRecibo, deHoy, menos, deMas, preguntaPorElExceso } = comparado;
  const hastaLoDepositado = depositado - contexto.marcadoCentavos;
  if (menos) {
    const falta = edicion.eleccionDelResto === 'falta';
    return { ...comparado, enviado: falta ? deHoy + edicion.yaNoIbaCentavos : hastaLoDepositado };
  }
  const sobra = preguntaPorElExceso && edicion.eleccionDelExceso === 'sobra';
  return { ...comparado, enviado: deMas && !sobra ? Math.min(hastaLoDepositado, sinRecibo) : deHoy };
}

/** Lo que el total pasa de lo guardado. Solo se sabe aquí con parte ya usada; lo demás lo avisa el servidor. */
function excesoDe(totalCentavos: number, contexto: ContextoDelDeposito): number {
  const { marcadoCentavos, sinMarcarCentavos, topeCentavos } = contexto;
  const usado = yaUsadoCentavos(topeCentavos);
  if (usado === 0) return 0;
  return Math.max(0, totalCentavos - Math.max(0, marcadoCentavos + sinMarcarCentavos - usado));
}

export function cuentasDelDeposito(edicion: EdicionDeDeposito, contexto: ContextoDelDeposito): CuentasDelDeposito {
  const { marcadoCentavos, topeCentavos } = contexto;
  const { escrito, menos, enviado, preguntaPorElExceso } = repartoDeLoDepositado(edicion, contexto);
  const total = marcadoCentavos + enviado;
  const depositado = escrito.depositado === undefined ? total : escrito.depositado;
  const montoNoPositivo = typeof escrito.depositado === 'number' && escrito.depositado <= 0;
  return {
    marcadoCentavos,
    sinReciboCentavos: enviado,
    totalCentavos: total,
    depositadoCentavos: depositado,
    montoNoPositivo,
    diferenciaCentavos: depositado === null || montoNoPositivo ? 0 : depositado - total,
    preguntaPorElResto: menos,
    preguntaPorElExceso,
    excesoCentavos: excesoDe(total, contexto),
    noVaCentavos: marcadoCentavos > 0 ? Math.max(0, -enviado) : 0,
    sobreElTopeCentavos: topeCentavos === null ? 0 : Math.max(0, enviado - Math.max(0, topeCentavos)),
    faltanRecibos: marcadoCentavos === 0 && yaUsadoCentavos(topeCentavos) > 0,
    sinReciboMalEscrito: escrito.sinRecibo === null,
  };
}
