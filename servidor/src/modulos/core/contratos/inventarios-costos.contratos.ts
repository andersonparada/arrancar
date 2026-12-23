/**
 * Lo que los eventos de costo de Inventarios dicen de cada salida afectada (`docs/modulos/diseno-contabilidad.md`
 * §CT-INV-b.5). El dinero va en centavos enteros.
 */
type TipoDeInventario = string;

/** A dónde fue una salida del kardex: lo que necesita quien contabiliza un cambio de su costo (CT-INV-b). */
export interface DestinoDeSalidaEnEvento {
  movimientoId: string;
  documentoId: string;
  clase: string;
  fecha: string;
  tipoDeInventario: TipoDeInventario;
  destino: string | null;
  causa: string | null;
  conSoporte: boolean | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  activoFijoId: string | null;
  moduloDeOrigen: string | null;
}

/** La parte de un reparto que se llevó una salida, con el signo del reparto: positiva en un flete, negativa en una rebaja. */
export type PorSalida = DestinoDeSalidaEnEvento & { montoCentavos: number };

/** Lo que la empresa decidió (congelado al ocurrir) y las obras ya en uso que el costo ya no puede alcanzar. */
export interface PoliticaDelCostoEnEvento {
  /** Nulo con Contabilidad apagada: se usa el valor vigente al contabilizar. */
  ajusteDeLoSalido?: 'segun_destino' | 'costo_de_ventas' | null;
  /** A dónde va lo que otro módulo ya sacó de lo producido; con el mismo nulo. */
  ajusteDeLoProducido?: 'variacion' | 'cuenta_del_destino' | null;
  obrasEnUso?: string[];
}

/** Lo que de un reparto absorbió una entrada, lo que fue a resultados y a qué salidas, con su signo. */
export interface RepartoAjustadoEnEvento {
  movimientoDeEntradaId: string;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
  /** El del movimiento de valor: a esa cuenta de inventario va lo absorbido. */
  tipoDeInventario?: TipoDeInventario;
  /** El de la entrada original: el de lo que no tiene salida. */
  tipoDeLaEntrada?: TipoDeInventario;
  porSalida?: PorSalida[];
  /** El exceso de una rebaja sobre lo que queda: va al costo de ventas del tipo de la entrada. */
  sinSalidaCentavos?: number;
}

/** El cambio de costo de una salida (o devolución) ya registrada; positivo, costó o entró a más. */
export type DiferenciaDeSalidaEnEvento = DestinoDeSalidaEnEvento & {
  diferenciaCentavos: number;
  /** El valor sin existencia que además sale (devolución a proveedor). */
  residuoCentavos: number;
  /** Solo en una devolución de venta: el tipo de la salida que devuelve. */
  tipoOriginal?: TipoDeInventario;
};

/** El cambio de un reparto ya registrado: cada salida lleva la **diferencia**. */
export interface DiferenciaDeRepartoEnEvento {
  documentoId: string;
  movimientoDeEntradaId: string;
  diferenciaAbsorbidoCentavos: number;
  diferenciaAResultadosCentavos: number;
  fecha?: string;
  /** El del movimiento de valor. */
  tipoDeInventario?: TipoDeInventario;
  tipoDeLaEntrada?: TipoDeInventario;
  porSalida?: PorSalida[];
  sinSalidaCentavos?: number;
  moduloDeOrigen?: string | null;
}

/** La existencia que cruzó de un tipo de inventario a otro (se anuló o se registró algo anterior al cambio). */
export interface ArrastreEnEvento {
  deTipo: TipoDeInventario;
  aTipo: TipoDeInventario;
  fecha: string;
  diferenciaCentavos: number;
}
