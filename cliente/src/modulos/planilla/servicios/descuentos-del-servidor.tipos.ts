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

/** Lo que hace falta saber para anular por error un anticipo (§37.27). */
export interface DatosParaCorregir {
  /** Solo en un anticipo cargado por Excel como saldo inicial: cuándo se entregó de verdad. */
  fechaDeEntregaAnterior?: string | null;
  /** Solo en un anticipo que se puede corregir: el día en que se registró su entrega, tope de la corrección. */
  diaDeRegistroDeLaEntrega?: string | null;
}

export interface EstadoDeLaPersona {
  /** Su reintegro se puede devolver con el finiquito (§37.31, 4): sin relación abierta, o una terminada sin finiquito. */
  seDevuelveConElFiniquito?: boolean;
  /** Su efectivo está asignado a un retiro y sin entregar. */
  entregaPendiente?: boolean;
  /** Llega a quien ve descuentos, aunque no vea trabajadores. */
  trabajadorNombre?: string | null;
}
