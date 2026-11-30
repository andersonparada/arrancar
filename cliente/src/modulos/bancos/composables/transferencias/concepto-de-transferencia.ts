import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Concepto } from '../../servicios/conceptos.api';
import type { TipoDeCuenta } from '../../servicios/cuentas-bancarias.api';

/** Pagar una tarjeta (cuenta monetaria → tarjeta) o recibir un adelanto de efectivo (tarjeta → cuenta monetaria). */
export type MovimientoDeTarjeta = 'pago' | 'adelanto';

const CLAVE_DEL_PROPUESTO: Record<MovimientoDeTarjeta, string> = {
  pago: 'pago_de_tarjeta_de_credito',
  adelanto: 'adelanto_de_tarjeta_de_credito',
};

const NOMBRE_DEL_PROPUESTO: Record<MovimientoDeTarjeta, string> = {
  pago: 'Pago de tarjetas de crédito',
  adelanto: 'Adelantos de efectivo de tarjetas',
};

/** El nombre del concepto que el servidor aplica solo cuando el usuario no puede ver el catálogo de conceptos. */
export const nombreDelPropuesto = (movimiento: MovimientoDeTarjeta): string => NOMBRE_DEL_PROPUESTO[movimiento];

/** Si hay que traer el catálogo: ventana abierta, una tarjeta de por medio y permiso para ver conceptos. */
export const debeCargarConceptos = (
  abierta: boolean,
  movimiento: MovimientoDeTarjeta | null,
  puede: boolean,
): boolean => abierta && movimiento !== null && puede;

const esTarjeta = (tipo: TipoDeCuenta | null): boolean => tipo === 'tarjeta_de_credito';

/**
 * Qué clase de transferencia con tarjeta es, o `null` si el concepto no aplica (ninguna cuenta es tarjeta, o las dos lo
 * son: el servidor la rechaza). Los tipos son `null` mientras no se elige la cuenta.
 */
export function movimientoDeTarjeta(
  origen: TipoDeCuenta | null,
  destino: TipoDeCuenta | null,
): MovimientoDeTarjeta | null {
  if (esTarjeta(origen) === esTarjeta(destino)) return null;
  return esTarjeta(destino) ? 'pago' : 'adelanto';
}

/** El concepto que propone el sistema para esa transferencia (el de sistema de la tarjeta), si el catálogo lo trae. */
export const conceptoPropuesto = (conceptos: readonly Concepto[], movimiento: MovimientoDeTarjeta): Concepto | null =>
  conceptos.find((concepto) => concepto.claveDeSistema === CLAVE_DEL_PROPUESTO[movimiento] && concepto.activo) ?? null;

/** El concepto cabe en la pata de la cuenta monetaria: el pago es un débito; el adelanto se anota en las dos patas (ambos). */
function sirve(concepto: Concepto, movimiento: MovimientoDeTarjeta): boolean {
  if (!concepto.activo || concepto.claveDeSistema) return false;
  return movimiento === 'pago' ? concepto.aplicaA !== 'credito' : concepto.aplicaA === 'ambos';
}

/**
 * Los conceptos para elegir: el propuesto primero y los de la empresa que sirven, por nombre (P-1 b: la política de
 * Operación o Financiamiento la elige la empresa). Nunca otro concepto de sistema: el servidor lo rechaza.
 */
export function opcionesDeConceptoDeTransferencia(
  conceptos: readonly Concepto[],
  movimiento: MovimientoDeTarjeta,
): OpcionDeRegistro[] {
  const propuesto = conceptoPropuesto(conceptos, movimiento);
  const propios = conceptos
    .filter((concepto) => sirve(concepto, movimiento))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const lista = propuesto ? [propuesto, ...propios] : propios;
  return lista.map((concepto) => ({ valor: concepto.id, texto: concepto.nombre }));
}

/** El concepto elegido si sigue entre las opciones; si no, el propuesto (o ninguno si el catálogo no lo trae). */
export function conceptoVigenteDeTransferencia(
  opciones: readonly OpcionDeRegistro[],
  elegido: string | null,
  propuesto: Concepto | null,
): string | null {
  if (elegido && opciones.some((opcion) => opcion.valor === elegido)) return elegido;
  return propuesto?.id ?? null;
}

/** La actividad del flujo de efectivo del concepto elegido, para decirla junto al selector. */
export function actividadDelConcepto(conceptos: readonly Concepto[], elegido: string | null): string | null {
  const actividad = conceptos.find((concepto) => concepto.id === elegido)?.actividadDeFlujo;
  if (actividad === 'operacion') return 'Operación';
  if (actividad === 'financiamiento') return 'Financiamiento';
  if (actividad === 'inversion') return 'Inversión';
  return null;
}
