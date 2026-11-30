import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ClaseDeMedio, TipoDeMovimientoDeCaja } from './esperado-del-turno.js';
import { MovimientoInvalido } from './errores-de-movimientos.js';

/** Los tipos que una persona registra a mano; el abono de cartera y la devolución nacen de sus propios pasos. */
export const TIPOS_MANUALES = ['ingreso', 'gasto', 'compra_de_inventario', 'retiro', 'deposito', 'traslado'] as const;
export type TipoManual = (typeof TIPOS_MANUALES)[number];

const P = 'cuentas-por-cobrar.movimientos';

/** El permiso de cada tipo (S-02): la ruta es una sola y el caso de uso exige el de su tipo. */
export const PERMISO_DE_TIPO: Readonly<Record<TipoManual, string>> = {
  ingreso: `${P}.ingresar`,
  gasto: `${P}.gastar`,
  compra_de_inventario: `${P}.comprar`,
  retiro: `${P}.retirar`,
  deposito: `${P}.depositar`,
  traslado: `${P}.trasladar`,
};

/** Quien puede confirmar o rechazar un traslado o un depósito en tránsito. */
export const PERMISO_DE_CONFIRMAR = `${P}.confirmar`;
export const PERMISO_DE_ANULAR = `${P}.anular`;

/** Clases de medio que admite cada tipo: lo que sale al banco o a otra caja puede ser efectivo o cheques. */
const MEDIOS_POR_TIPO: Readonly<Record<TipoDeMovimientoDeCaja, readonly ClaseDeMedio[]>> = {
  ingreso: ['efectivo', 'cheque'],
  gasto: ['efectivo'],
  compra_de_inventario: ['efectivo'],
  retiro: ['efectivo'],
  deposito: ['efectivo', 'cheque'],
  traslado: ['efectivo', 'cheque'],
  abono_de_cartera: ['efectivo', 'cheque', 'otro'],
  devolucion: ['efectivo', 'cheque', 'otro'],
};

export const admiteElMedio = (tipo: TipoDeMovimientoDeCaja, clase: ClaseDeMedio): boolean =>
  MEDIOS_POR_TIPO[tipo].includes(clase);

/** Concepto obligatorio: el ingreso y el gasto dicen para qué fueron (§9.7). */
export const llevaConcepto = (tipo: TipoDeMovimientoDeCaja): boolean => tipo === 'ingreso' || tipo === 'gasto';

/** Deposito y traslado salen de la caja pero no se ganan ni se pierden: esperan confirmación. */
export const esDeTransito = (tipo: TipoDeMovimientoDeCaja): boolean => tipo === 'deposito' || tipo === 'traslado';

/** El gasto y la compra sobre el tope exigen comprobante y una segunda persona (§5.5). */
export const superaElTope = (tipo: TipoDeMovimientoDeCaja, montoEnCentavos: number, topeEnCentavos: number): boolean =>
  (tipo === 'gasto' || tipo === 'compra_de_inventario') && montoEnCentavos > topeEnCentavos;

/** El retiro del dueño exige una segunda persona desde el primer centavo (VJ-P13); el gasto, sobre el tope. */
export const exigeSegundaPersona = (
  tipo: TipoDeMovimientoDeCaja,
  montoEnCentavos: number,
  topeEnCentavos: number,
): boolean => tipo === 'retiro' || superaElTope(tipo, montoEnCentavos, topeEnCentavos);

/** La acción que se autoriza con una segunda persona: la compra de inventario va con el mismo tope que el gasto. */
export const accionAutorizable = (tipo: TipoDeMovimientoDeCaja): 'retiro' | 'gasto' =>
  tipo === 'retiro' ? 'retiro' : 'gasto';

/**
 * El monto escrito (`"150.00"`) en centavos enteros.
 * @throws MovimientoInvalido si no es un número con a lo sumo dos decimales.
 */
export function centavosDelMonto(texto: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(texto.trim()))
    throw new MovimientoInvalido('El monto no es un número válido.', 'monto');
  return aCentavos(texto);
}
