/** Lo que el servidor calcula de un descuento para que la pantalla no lo deduzca (§37.18, k). */
import type { ClaseDeDescuento } from './descuentos.tipos';

export type AccionDeDescuento = 'corregir' | 'terminar' | 'anular' | 'pagar' | 'registrar_otro';

export interface AccionPosible {
  accion: AccionDeDescuento;
  bloqueo: string | null;
}

export interface ConceptoElegible {
  id: string;
  nombre: string;
  clase: ClaseDeDescuento;
}
