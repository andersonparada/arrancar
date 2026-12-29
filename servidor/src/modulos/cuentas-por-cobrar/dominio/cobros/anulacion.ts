import { CobroDeCompensacion } from '../compensaciones/errores.js';
import { ReciboDeUnaVenta } from '../errores-de-credito.js';
import {
  AnulacionDeUnDiaAnterior,
  CobroConDevoluciones,
  CobroDeCaja,
  CobroDepositado,
  CobroNoSeAnulaAqui,
  CobroNoVigente,
} from '../errores-de-saldos.js';
import type { CobroConSaldo } from '../saldo-a-favor.js';

/** Las formas que se anulan desde Cobros; anular las de la caja, con su grupo de recibos, es de VCJ-8. */
const FORMAS_QUE_SE_ANULAN: readonly CobroConSaldo['forma'][] = [
  'deposito',
  'nota_ligada',
  'solo_retenciones',
  'directo',
  'cuenta_de_apertura',
];

export interface SituacionDelCobro {
  tieneDevoluciones: boolean;
  hoy: string;
  /** Si quien anula puede anular pagos de un día anterior (§24.8-M.1). */
  puedeAnularDelPasado: boolean;
}

/**
 * Las dos mitades de una compensación solo se deshacen juntas, desde ella.
 * @throws CobroDeCompensacion
 */
export function exigirQueNoSeaDeCompensacion({ forma, referencia }: Pick<CobroConSaldo, 'forma' | 'referencia'>): void {
  if (forma === 'compensacion') throw new CobroDeCompensacion(referencia ?? null);
}

/** Vigente y de los que nacen en Cobros, no en la caja. */
function exigirCobroDeAqui(cobro: CobroConSaldo): void {
  if (cobro.estado !== 'vigente') throw new CobroNoVigente();
  exigirQueNoSeaDeCompensacion(cobro);
  if (cobro.forma === 'caja') throw new CobroDeCaja();
  if (cobro.enGrupo || !FORMAS_QUE_SE_ANULAN.includes(cobro.forma)) throw new CobroNoSeAnulaAqui();
}

/**
 * §8.4 de cartera y §24.8-M: solo un cobro vigente, que no sea de la caja ni de un grupo, sin efectivo ya depositado ni
 * saldo ya devuelto; y un cobro directo de un día anterior pide el permiso de los turnos cerrados.
 * @throws CobroNoVigente, CobroDeCaja, CobroNoSeAnulaAqui, CobroDepositado, CobroConDevoluciones, AnulacionDeUnDiaAnterior
 */
export function exigirCobroAnulable(cobro: CobroConSaldo, situacion: SituacionDelCobro): void {
  exigirCobroDeAqui(cobro);
  if (cobro.ventaId) throw new ReciboDeUnaVenta('Este recibo nació de una venta: se anula anulando la venta.');
  if (cobro.depositoDeEfectivoId !== null) throw new CobroDepositado();
  if (situacion.tieneDevoluciones) throw new CobroConDevoluciones();
  const delPasado = cobro.forma === 'directo' && cobro.fecha < situacion.hoy;
  if (delPasado && !situacion.puedeAnularDelPasado) throw new AnulacionDeUnDiaAnterior();
}
