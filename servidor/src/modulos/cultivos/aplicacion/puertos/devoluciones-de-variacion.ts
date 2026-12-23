import type { AjusteAVariacion } from './aplicaciones.js';

/** Algo que está en variación y que la reapertura de un ciclo devuelve. La fecha es la suya (o la de su división). */
export type PendienteDeVariacion =
  | { clase: 'ajuste_de_division'; ajusteId: string; fecha: string }
  | { clase: 'recalculo_propio'; recalculoId: string; fecha: string }
  /** La parte de un recálculo cuyo ciclo de origen sigue cerrado. */
  | { clase: 'parte_del_origen'; divisionId: string; recalculoId: string; fecha: string };

/** Un ajuste que la devolución creó, con el insumo cuyo recálculo lo causó. */
export interface AjusteDevuelto extends AjusteAVariacion {
  articuloId: string;
}

/** Un recálculo propio que volvió al ciclo: la fila `desde_variacion` nueva. */
export interface RecalculoDevuelto {
  recalculoId: string;
  restituyeAId: string;
  aplicacionId: string;
  movimientoId: string;
  articuloId: string;
  cicloId: string;
  localidadId: string;
  cultivoId: string;
  claseDeCiclo: string;
  documentoDeCostoId: string | null;
  fecha: string;
  montoCentavos: number;
}

/**
 * Lo que se lee de la fila devuelta. El ciclo, su cultivo y su clase los pone quien reabre: leerlos pediría pasar por la
 * aplicación, que lleva el alcance por bodega, y quien reabre puede no ver la bodega.
 */
export type RecalculoRestituido = Omit<RecalculoDevuelto, 'cicloId' | 'cultivoId' | 'claseDeCiclo'>;

export interface Devolucion {
  recalculo: RecalculoRestituido | null;
  ajustes: AjusteDevuelto[];
}

/** Lo que vuelve de la variación a un ciclo que se reabre (CU-CT-b ajuste (b) y CU-CT-c). */
export interface DevolucionesDeVariacion {
  /** Vacío si el operador no ve la localidad del ciclo. */
  pendientesDe(cicloId: string): Promise<PendienteDeVariacion[]>;
  /**
   * Devuelve uno al ciclo, que ya está abierto, y regulariza la cadena de ciclos que salieron de él.
   * @returns lo creado; todo vacío si ya se había devuelto.
   */
  devolver(pendiente: PendienteDeVariacion, fecha: string): Promise<Devolucion>;
}
