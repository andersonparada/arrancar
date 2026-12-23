/**
 * Órdenes, preguntas y avisos de `inventarios` entre módulos: lo que otros módulos le piden (salidas por venta, para
 * otro módulo, anulaciones por origen) y lo que él les pregunta. Se re-exporta desde `inventarios.contratos.ts`.
 */
import type { HallazgoDeOtroModuloEnElCierre } from './inventarios.contratos.js';

/** El documento de otro módulo (la venta, o su línea en una descarga posterior) que ordena un documento de Inventarios. */
export interface OrigenDeOrdenDeInventarios {
  modulo: string;
  documentoId: string;
}

/** Un renglón de una orden: la cantidad va como texto en la unidad escrita (la base si no se indica). */
export interface RenglonDeOrdenDeInventarios {
  articuloId: string;
  loteId?: string | null;
  cantidad: string;
  unidadId?: string | null;
}

/** Lo que costó cada renglón, en el mismo orden en que se pidió; en centavos enteros, siempre en positivo. */
export interface CostoDeRenglonDeOrden {
  articuloId: string;
  movimientoId: string;
  costoCentavos: number;
}

/** El documento que dejó una orden: su costo (el cajero no lo ve, §14.1 de Ventas) y el de cada renglón. */
export interface RespuestaDeOrdenDeInventarios {
  documentoId: string;
  numero: number;
  costoCentavos: number;
  porLinea: CostoDeRenglonDeOrden[];
}

/** Las clases de documento que se anulan por la orden de su origen (A-14). */
export type ClaseAnulablePorOrigen =
  | 'salida_por_consumo'
  | 'salida_por_venta'
  | 'devolucion_de_venta'
  | 'salida_a_produccion'
  | 'entrada_de_produccion'
  | 'costo_adicional'
  | 'rebaja_de_costo';

declare module './mediador.contratos.js' {
  /**
   * Órdenes de Inventarios (ver `docs/modulos/diseno-ventas-y-caja.md` §7.1 y §13.1). Corren en la transacción de quien
   * las pide, con su operador (la bodega debe estar entre las que ve) y **sin** permiso propio: lo exige la ruta de
   * origen. Son idempotentes por `origen`: repetir una orden devuelve el documento vigente que ya dejó.
   */
  interface OrdenesEntreModulos {
    /** Saca de la bodega lo vendido, al costo del método. */
    'inventarios.registrar_salida_por_venta': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        renglones: RenglonDeOrdenDeInventarios[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /** Devuelve a su bodega lo vendido, al costo vigente de su salida (A-15). `origen` es la devolución, no la venta. */
    'inventarios.registrar_devolucion_de_venta': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        fecha: string;
        observaciones?: string | null;
        renglones: { movimientoDeSalidaId: string; cantidad: string; unidadId?: string | null }[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /**
     * Saca de la bodega lo que consume otro módulo (medicinas y alimento de Ganadería, insumos de una siembra): una salida
     * por consumo con destino `otro_modulo`, al costo del método. `origen.modulo` es el módulo de destino y
     * `origen.documentoId` su referencia. El concepto de gasto es lo que Contabilidad lleva a gasto (GA-1); si no viene,
     * se toma el que propone el primer artículo (INV-A10). Si aun así falta, la salida no va a gasto y el módulo la
     * capitaliza, salvo que pida `exigirConceptoDeGasto` (Ganadería en GA-1): entonces se rechaza. Anular: `inventarios.anular_documento_de_origen` con la clase
     * `salida_por_consumo`.
     */
    'inventarios.registrar_salida_para_otro_modulo': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        conceptoDeGastoId?: string | null;
        exigirConceptoDeGasto?: boolean;
        localidadId?: string | null;
        departamentoId?: string | null;
        renglones: RenglonDeOrdenDeInventarios[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /**
     * Exige que el mes de la fecha siga abierto y mantiene hasta el fin de la transacción el candado compartido del
     * cierre: lo pide quien registra algo que saldrá del kardex después (una venta por descargar), para que el mes no se
     * cierre a la vez. Lanza `MesCerrado`.
     */
    'inventarios.exigir_mes_abierto': { datos: { fecha: string }; respuesta: { periodo: string } };
    /** Anula el documento que ordenó ese origen; es la única forma de anularlo (A-14). */
    'inventarios.anular_documento_de_origen': {
      datos: { origen: OrigenDeOrdenDeInventarios; clase: ClaseAnulablePorOrigen; motivo: string };
      respuesta: { documentoId: string };
    };
  }

  interface PreguntasEntreModulos {
    /**
     * Antes de cerrar un mes del inventario, Inventarios pregunta a los demás módulos activos qué saben que afecte
     * ese cierre (por ejemplo, materiales que salieron hacia una obra y no se han capitalizado). `periodo` es
     * `aaaa-mm-01`; el operador lleva la empresa del cierre. Quien no tiene nada que decir responde `null`.
     */
    'inventarios.revisar_cierre_del_mes': {
      datos: { empresaId: string; periodo: string };
      respuesta: { nombreDelModulo: string; hallazgos: HallazgoDeOtroModuloEnElCierre[] } | null;
    };
  }
  interface AvisosEntreModulos {
    /**
     * Una salida de Inventarios hacia un activo en construcción (`obra_de_activo_fijo`) está por anularse: Activos fijos
     * anula su costo o lanza su error (por ejemplo, si el activo ya se puso en uso); el error deshace la anulación.
     */
    'inventarios.salida_por_anular': { documentoId: string; activoId: string };
  }
}

export {};
