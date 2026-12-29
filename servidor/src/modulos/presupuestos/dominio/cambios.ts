import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { CambioDePresupuestoRechazado, PresupuestoInvalido } from './errores-de-presupuestos.js';
import { MAXIMO_EN_CENTAVOS } from './renglon.js';
import type { MedidaDeRubro } from './rubro.js';

export const CLASES_DE_CAMBIO = ['ampliacion', 'reduccion', 'traslado'] as const;
export type ClaseDeCambio = (typeof CLASES_DE_CAMBIO)[number];

export const LARGO_DEL_MOTIVO = 300;

/** El renglón que se cambia, con lo que hoy tiene vigente. */
export interface RenglonVigente {
  id: string;
  mide: MedidaDeRubro;
  vigenteEnCentavos: number;
}

/** Una línea del historial de cambios; el monto lleva signo. */
export interface LineaDeCambio {
  renglonId: string;
  montoCentavos: number;
  clase: ClaseDeCambio;
  trasladoId: string | null;
}

export interface Movimiento {
  clase: ClaseDeCambio;
  renglon: RenglonVigente;
  /** Solo en un traslado: a dónde va lo que sale de `renglon`. */
  destino?: RenglonVigente;
  /** Siempre positivo, con hasta dos decimales. */
  monto: string;
  /** Une las dos partes de un traslado. */
  trasladoId: string;
}

function montoPositivo(monto: string): number {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(monto) || aCentavos(monto) === 0)
    throw new PresupuestoInvalido('El monto del cambio va con hasta dos decimales y es mayor que cero.');
  return aCentavos(monto);
}

function exigirQueNoQuedeNegativo({ vigenteEnCentavos }: RenglonVigente, resta: number): void {
  if (resta > vigenteEnCentavos)
    throw new CambioDePresupuestoRechazado('No se puede quitar más de lo que el renglón tiene vigente.');
}

/** La suma se revisa aquí para decirlo claro; la base solo sabría rechazarla. */
function exigirQueQuepa({ vigenteEnCentavos }: RenglonVigente, suma: number): void {
  if (vigenteEnCentavos + suma > MAXIMO_EN_CENTAVOS)
    throw new CambioDePresupuestoRechazado('Con este cambio el renglón pasa del monto máximo permitido.');
}

function traslado({ renglon, destino, trasladoId }: Movimiento, centavos: number): LineaDeCambio[] {
  if (!destino || destino.id === renglon.id) throw new PresupuestoInvalido('Elija a qué otro renglón se traslada.');
  if (destino.mide !== renglon.mide)
    throw new CambioDePresupuestoRechazado('Solo se traslada entre rubros que miden lo mismo.');
  exigirQueNoQuedeNegativo(renglon, centavos);
  exigirQueQuepa(destino, centavos);
  const comun = { clase: 'traslado' as const, trasladoId };
  return [
    { ...comun, renglonId: renglon.id, montoCentavos: -centavos },
    { ...comun, renglonId: destino.id, montoCentavos: centavos },
  ];
}

/**
 * Lo que se anota en el historial por un movimiento. Vigente = original + la suma de sus cambios, y nunca baja de cero;
 * las dos partes de un traslado suman cero.
 * @throws PresupuestoInvalido o CambioDePresupuestoRechazado si el movimiento no se puede.
 */
export function lineasDeCambio(movimiento: Movimiento): LineaDeCambio[] {
  const centavos = montoPositivo(movimiento.monto);
  const { clase, renglon } = movimiento;
  if (clase === 'traslado') return traslado(movimiento, centavos);
  if (clase === 'reduccion') exigirQueNoQuedeNegativo(renglon, centavos);
  else exigirQueQuepa(renglon, centavos);
  const montoCentavos = clase === 'ampliacion' ? centavos : -centavos;
  return [{ renglonId: renglon.id, montoCentavos, clase, trasladoId: null }];
}
