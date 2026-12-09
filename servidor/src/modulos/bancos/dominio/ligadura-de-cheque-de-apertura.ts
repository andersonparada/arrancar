import {
  ChequeDeAperturaNoLigable,
  NotaDeCreditoNoLigable,
  PagoSustitutoConOrigen,
  PagoSustitutoNoLigable,
} from './errores-de-cheque-de-apertura.js';
import { MovimientoAnulado, MovimientoYaRevertido } from './errores.js';
import { OrigenDelMovimientoNoCoincide } from './errores-de-origen.js';
import type { OrigenDeMovimiento } from './origen-de-movimiento.js';
import type { PropiedadesDeMovimiento } from './propiedades-de-movimiento.js';

/**
 * El posfechado de la carga inicial pasa a ser del documento de otro módulo (Cuentas por pagar liga el pago de una
 * factura del saldo inicial). No cambia monto, fecha, número, conciliación ni impresión.
 * @throws ChequeDeAperturaNoLigable si no es un posfechado de apertura, está anulado o revertido, o ya tiene origen.
 */
export function ligarAlOrigen(
  propiedades: PropiedadesDeMovimiento,
  origen: OrigenDeMovimiento,
  conceptoId: string,
): PropiedadesDeMovimiento {
  const { tipo, parteDeApertura, anuladoEn, revertidoEn, revierteAId, moduloDeOrigen } = propiedades;
  const ligable = tipo === 'cheque' && parteDeApertura === 'cheque_posfechado' && moduloDeOrigen === null;
  if (!ligable || anuladoEn || revertidoEn || revierteAId) throw new ChequeDeAperturaNoLigable();
  return { ...propiedades, moduloDeOrigen: origen.modulo, documentoDeOrigenId: origen.documentoId, conceptoId };
}

/**
 * El movimiento con que se pagó, después del corte, la factura de un cheque de apertura anulado pasa a ser de la decisión
 * de Cuentas por pagar (pone su origen y su concepto). No cambia monto, fecha ni conciliación. `primerDia` es el primer
 * día posterior al corte (la fecha de inicio de la empresa).
 * @throws PagoSustitutoConOrigen si ya tiene origen; PagoSustitutoNoLigable si no es un débito vigente, posterior al
 *   corte y fuera de la carga inicial.
 */
export function ligarPagoSustituto(
  propiedades: PropiedadesDeMovimiento,
  datos: { origen: OrigenDeMovimiento; conceptoId: string; primerDia: string },
): PropiedadesDeMovimiento {
  if (propiedades.moduloDeOrigen !== null) throw new PagoSustitutoConOrigen();
  if (!esLigableComoSustituto(propiedades, datos.primerDia)) throw new PagoSustitutoNoLigable();
  const { origen, conceptoId } = datos;
  return { ...propiedades, moduloDeOrigen: origen.modulo, documentoDeOrigenId: origen.documentoId, conceptoId };
}

function esLigableComoSustituto(propiedades: PropiedadesDeMovimiento, primerDia: string): boolean {
  const { tipo, saldoInicial, parteDeApertura, transferenciaId, fecha } = propiedades;
  const esDebito = tipo === 'cheque' || tipo === 'debito';
  const fueraDeLaCarga = !saldoInicial && parteDeApertura === null && transferenciaId === null;
  return esDebito && fueraDeLaCarga && fecha >= primerDia && estaVigente(propiedades);
}

const estaVigente = ({ anuladoEn, revertidoEn, revierteAId }: PropiedadesDeMovimiento): boolean =>
  !anuladoEn && !revertidoEn && !revierteAId;

/**
 * Quita el origen que puso `ligarAlOrigen`; el concepto vuelve al que se le da (sin clasificar). Solo un posfechado
 * de la carga inicial: el pago normal de otro módulo no se desliga por aquí.
 * @throws OrigenDelMovimientoNoCoincide si no es un posfechado ligado a ese documento; MovimientoAnulado o
 * MovimientoYaRevertido si ya no está vigente.
 */
export function desligarDelOrigen(
  propiedades: PropiedadesDeMovimiento,
  origen: OrigenDeMovimiento,
  conceptoId: string,
): PropiedadesDeMovimiento {
  return quitarOrigen(propiedades, origen, {
    conceptoId,
    delTipoEsperado: propiedades.parteDeApertura === 'cheque_posfechado',
  });
}

/**
 * Quita el origen que puso `ligarPagoSustituto`. Solo un cheque o débito fuera de la carga inicial.
 * @throws OrigenDelMovimientoNoCoincide si no es un pago sustituto ligado a ese documento; MovimientoAnulado o
 * MovimientoYaRevertido si ya no está vigente.
 */
export function desligarPagoSustituto(
  propiedades: PropiedadesDeMovimiento,
  origen: OrigenDeMovimiento,
  conceptoId: string,
): PropiedadesDeMovimiento {
  const { tipo, saldoInicial, parteDeApertura, transferenciaId } = propiedades;
  const esDebito = tipo === 'cheque' || tipo === 'debito';
  const fueraDeLaCarga = !saldoInicial && parteDeApertura === null && transferenciaId === null;
  return quitarOrigen(propiedades, origen, { conceptoId, delTipoEsperado: esDebito && fueraDeLaCarga });
}

function quitarOrigen(
  propiedades: PropiedadesDeMovimiento,
  origen: OrigenDeMovimiento,
  opciones: { conceptoId: string; delTipoEsperado: boolean },
): PropiedadesDeMovimiento {
  const { conceptoId, delTipoEsperado } = opciones;
  const { moduloDeOrigen, documentoDeOrigenId } = propiedades;
  const ligado = delTipoEsperado && moduloDeOrigen === origen.modulo && documentoDeOrigenId === origen.documentoId;
  if (!ligado) throw new OrigenDelMovimientoNoCoincide();
  if (propiedades.anuladoEn) throw new MovimientoAnulado();
  if (propiedades.revertidoEn) throw new MovimientoYaRevertido();
  return { ...propiedades, moduloDeOrigen: null, documentoDeOrigenId: null, conceptoId };
}

/**
 * Una nota de crédito suelta y vigente pasa a ser de un documento de otro módulo (el depósito de caja que confirma). No
 * cambia monto, fecha ni conciliación; pone el origen y el concepto que se le da, y desde ahí el origen protege la nota de anularla, corregirla
 * o eliminarla sin el módulo.
 * @throws PagoSustitutoConOrigen si ya tiene origen; NotaDeCreditoNoLigable si no es un crédito suelto y vigente.
 */
export function ligarNotaDeCredito(
  propiedades: PropiedadesDeMovimiento,
  datos: { origen: OrigenDeMovimiento; conceptoId: string },
): PropiedadesDeMovimiento {
  if (propiedades.moduloDeOrigen !== null) throw new PagoSustitutoConOrigen();
  const { tipo, saldoInicial, parteDeApertura, transferenciaId } = propiedades;
  const suelta = tipo === 'credito' && !saldoInicial && parteDeApertura === null && transferenciaId === null;
  if (!suelta || !estaVigente(propiedades)) throw new NotaDeCreditoNoLigable();
  const { origen, conceptoId } = datos;
  return { ...propiedades, moduloDeOrigen: origen.modulo, documentoDeOrigenId: origen.documentoId, conceptoId };
}
