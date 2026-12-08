import type {
  OrigenDeOrdenDeInventarios,
  RenglonDeOrdenDeInventarios,
  RespuestaDeOrdenDeInventarios,
} from './inventarios.contratos.js';

/** Un renglón de lo que entra de una producción: lleva el costo fijo que calculó el origen, en centavos enteros. */
export interface RenglonDeEntradaDeProduccion extends RenglonDeOrdenDeInventarios {
  costoCentavos: number;
}

declare module './mediador.contratos.js' {
  /**
   * Órdenes de Inventarios para Cultivos y Producción (`docs/modulos/diseno-ventas-y-caja.md` §7.1, paso REC-2). Igual
   * que las de venta: corren en la transacción de quien las pide, sin permiso propio, idempotentes por `origen`, y se
   * anulan con `inventarios.anular_documento_de_origen`.
   */
  interface OrdenesEntreModulos {
    /** Saca de la bodega los insumos de una producción (aplicación, orden), al costo del método. */
    'inventarios.registrar_salida_a_produccion': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        renglones: RenglonDeOrdenDeInventarios[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /** Mete a la bodega lo producido (cosecha, producto terminado) al costo fijo que calculó el origen. */
    'inventarios.registrar_entrada_de_produccion': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        renglones: RenglonDeEntradaDeProduccion[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
  }
}
