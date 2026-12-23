import { sumar } from './cartera-al-corte.js';
import { cuentaEnElPeriodo, parteDeLaClase, type CobroDelPeriodo } from './cobro-del-periodo.js';
import type { FiltroDelReporteDeCobros } from './cobros-realizados.js';

const AYUDA =
  'No es dinero recibido en este período: son saldos iniciales que ya estaban cobrados antes de empezar en Arrancar. No lo busque en el banco ni en la caja.';

const SIN_LIMITAR = 'No la limitan los filtros de forma, medio ni cuenta.';

export const esDeLaCuentaDeApertura = ({ forma }: CobroDelPeriodo): boolean => forma === 'cuenta_de_apertura';

/**
 * «Dado por cobrado con la cuenta de apertura (sin dinero)»: lo aplicado y lo anulado en el período. Le aplican el
 * período, el cliente y la clase, no la forma, el medio ni la cuenta. Lo anulado dentro del período sale sin sumar.
 * Nulo si no hubo nada.
 */
export function armarCuentaDeApertura(aperturas: readonly CobroDelPeriodo[], filtro: FiltroDelReporteDeCobros) {
  if (!aperturas.length) return null;
  const { clase, forma, medio, cuentaBancariaId } = filtro;
  const filas = aperturas.map((cobro) => ({
    ...cobro,
    montoCentavos: parteDeLaClase(cobro, clase),
    suma: cuentaEnElPeriodo(cobro, filtro),
  }));
  const vigentes = aperturas.filter((cobro) => cuentaEnElPeriodo(cobro, filtro));
  const totalCentavos = sumar(vigentes, (cobro) => parteDeLaClase(cobro, clase));
  return {
    filas: filas.filter((fila) => clase === 'todas' || fila.montoCentavos > 0),
    totalCentavos,
    enOtraClaseCentavos: clase === 'todas' ? null : sumar(vigentes, (cobro) => cobro.montoCentavos) - totalCentavos,
    notas: forma || medio || cuentaBancariaId ? [AYUDA, SIN_LIMITAR] : [AYUDA],
  };
}
