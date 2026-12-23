import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { LigaDeMovimiento } from '../../servicios/movimientos.api';
import { explicacionDeLiga, type AccesoALigas } from '../movimientos/ligas-de-movimiento';
import { nombreDeModuloDeOrigen } from '../movimientos/origen-y-causa';

/** Lo de un cheque (de cualquiera de sus listas) que decide qué se explica. */
export interface ChequeLigado {
  moduloDeOrigen: string | null;
  puedeAnular: boolean;
  ligas: readonly LigaDeMovimiento[];
  estado?: 'disponible' | 'emitido' | 'anulado';
}

/** El aviso de lo generado por un módulo apagado, si ninguna liga suya lo dice ya. */
function avisoDeModuloInactivo(cheque: ChequeLigado, acceso: AccesoALigas): string[] {
  const { moduloDeOrigen: modulo, ligas } = cheque;
  if (!modulo || acceso.moduloActivo(modulo) || ligas.some((liga) => liga.modulo === modulo)) return [];
  return [
    `Para cambiar este cheque, pida a soporte que active ${nombreDeModuloDeOrigen(modulo)}: lo generó ese módulo.`,
  ];
}

/**
 * Por qué a un cheque no se le ofrece algo y cómo salir: con qué lo tiene ligado otro módulo, o que su módulo no está
 * activo. En uno anulado ya no queda nada que cambiar.
 */
export function avisosDeCheque(cheque: ChequeLigado, acceso: AccesoALigas): string[] {
  if (cheque.estado === 'anulado') return [];
  const nota = { marcadaParaModulo: null, puedeAnular: cheque.puedeAnular, esCheque: true };
  const deLigas = cheque.ligas.map((liga) => explicacionDeLiga(liga, nota, acceso));
  return [...deLigas, ...avisoDeModuloInactivo(cheque, acceso)];
}

/** Los mismos avisos como datos de la tarjeta. */
export const detallesDeAvisos = (cheque: ChequeLigado, acceso: AccesoALigas): DetalleDeRegistro[] =>
  avisosDeCheque(cheque, acceso).map((valor) => ({ etiqueta: 'Aviso', valor, largo: true }));

/** En Cheques caducos, por qué una fila va sin casilla; `null` si se puede anular. */
export function motivoSinCasilla(cheque: ChequeLigado, acceso: AccesoALigas): string | null {
  if (cheque.puedeAnular) return null;
  return avisosDeCheque(cheque, acceso).join(' ') || 'No se puede anular desde aquí.';
}
