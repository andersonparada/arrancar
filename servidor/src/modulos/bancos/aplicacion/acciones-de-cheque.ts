import type { CambioDeMovimiento } from '../../core/contratos/bancos.contratos.js';
import type { EstadoDelCheque } from '../dominio/cheque.js';
import { estaLimpio, esVigente, type HechosDeUnMovimiento } from './acciones-posibles.js';

/** Lo que la pantalla puede ofrecer de un cheque. */
export interface AccionesDeCheque {
  puedeAnular: boolean;
  puedeBlanquear: boolean;
  /** Emitido en Arrancar y todavía sin imprimir (la chequera además debe tener formato: lo dice el servidor al imprimir). */
  puedeImprimir: boolean;
  /** Emitido en Arrancar y ya impreso. */
  puedeReimprimir: boolean;
  /** Impreso, con su movimiento limpio: se puede pasar su pago a otro formulario. */
  puedePasarAOtroFormulario: boolean;
  /** Emitido en Arrancar e impreso: se puede anular como extraviado, aunque su mes ya esté conciliado (con su inverso). */
  puedeDeclararExtraviado: boolean;
  /** «No negociable» y «Para abono en cuenta»: de un cheque de Bancos, emitido, vigente y sin imprimir. */
  puedeCorregirCondiciones: boolean;
}

/**
 * Un cheque se anula si no está anulado (el de la carga inicial ya marcado en una conciliación no: primero se desmarca); se blanquea si está emitido y su movimiento está limpio y no es de la carga
 * inicial (no se emitió en Arrancar) y no se imprimió. Se imprime si está emitido en Arrancar y sin imprimir; se
 * reimprime si ya está impreso; solo un impreso con movimiento limpio pasa a otro formulario, y todo impreso de Arrancar se puede declarar extraviado. Los cheques nunca se
 * eliminan: su número ya se consumió. Lo que otro módulo rechazaría tampoco se ofrece.
 */
export function accionesDeCheque(
  estado: EstadoDelCheque,
  movimiento: HechosDeUnMovimiento | null,
  impreso = false,
): AccionesDeCheque {
  if (estado !== 'emitido' || movimiento === null) {
    const puedeAnular = estado !== 'anulado';
    const sinMovimiento = accionesDeImpresion(false, impreso, false);
    return { puedeAnular, puedeBlanquear: false, puedeCorregirCondiciones: false, ...sinMovimiento };
  }
  return sinLoImpedidoEnElCheque(accionesDeUnEmitido(movimiento, impreso), movimiento.impedidos ?? []);
}

function accionesDeUnEmitido(movimiento: HechosDeUnMovimiento, impreso: boolean): AccionesDeCheque {
  const deArrancar = movimiento.parteDeApertura === null;
  const sinImprimir = !impreso && !movimiento.esDeOtroModulo;
  return {
    puedeAnular: deArrancar || !movimiento.marcadoEnConciliacion,
    puedeBlanquear: sinImprimir && deArrancar && estaLimpio(movimiento),
    puedeCorregirCondiciones: sinImprimir && esVigente(movimiento),
    ...accionesDeImpresion(deArrancar, impreso, estaLimpio(movimiento)),
  };
}

/** Declarar extraviado es anular; imprimir y pasar a otro formulario no los rechaza ningún módulo. */
function sinLoImpedidoEnElCheque(
  acciones: AccionesDeCheque,
  impedidos: readonly CambioDeMovimiento[],
): AccionesDeCheque {
  const puedeAnular = acciones.puedeAnular && !impedidos.includes('anular');
  return {
    ...acciones,
    puedeAnular,
    puedeDeclararExtraviado: acciones.puedeDeclararExtraviado && !impedidos.includes('anular'),
    puedeBlanquear: acciones.puedeBlanquear && !impedidos.includes('blanquear'),
    puedeCorregirCondiciones: acciones.puedeCorregirCondiciones && !impedidos.includes('corregir'),
  };
}

/** Imprimir, reimprimir, pasar a otro formulario y declarar extraviado: solo de un cheque emitido en Arrancar. */
function accionesDeImpresion(deArrancar: boolean, impreso: boolean, limpio: boolean) {
  return {
    puedeImprimir: deArrancar && !impreso,
    puedeReimprimir: deArrancar && impreso,
    puedePasarAOtroFormulario: deArrancar && impreso && limpio,
    puedeDeclararExtraviado: deArrancar && impreso,
  };
}
