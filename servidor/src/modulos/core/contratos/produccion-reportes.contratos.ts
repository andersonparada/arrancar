import type {} from './mediador.contratos.js';

/** Lo vendido (entregado, menos lo devuelto) de un artículo en un período. Dinero en centavos; cantidades en unidad base. */
export interface VentasDeUnArticulo {
  articuloId: string;
  /** Lo que se vendió por sí solo y tiene costo: con esto se calcula el margen. */
  cantidad: string;
  ventaCentavos: number;
  costoCentavos: number;
  /** La parte de la venta hecha como pequeño contribuyente y el impuesto que le toca (0 en los demás regímenes). */
  impuestoDePequenoCentavos: number;
  /** Vendido por sí solo pero sin costo (sin descargar, o de una bodega que no se ve): fuera del margen. */
  cantidadSinCosto: string;
  ventaSinCostoCentavos: number;
  /** Lo que salió dentro de combos: tiene costo, pero el precio es del combo. */
  cantidadEnCombos: string;
  costoEnCombosCentavos: number;
  /** Devuelto que el cliente ya había consumido: el dinero volvió, pero sí se hizo y su costo sigue en lo vendido. */
  cantidadConsumida: string;
}

/** El gasto de un mes contra lo que se pasó al costo de lo hecho (`PRODUCCION.md` §10.5). Dinero en centavos. */
export interface GastoDeProduccionDelMes {
  manoDeObra: { pasado: number; gastado: number; enOtrosGastos?: boolean };
  gastosIndirectos: { pasado: number; gastado: number; enOtrosGastos?: boolean };
  manoDeObraSinCuenta?: boolean;
  /** La parte de la mano de obra gastada que no se deduce del impuesto sobre la renta. */
  manoDeObraNoDeducible?: number;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /** La responde Ventas: lo vendido de estos artículos. Con Ventas apagada nadie responde. */
    'produccion.ventas_de_articulos': {
      datos: { desde: string; hasta: string; articuloIds: string[] };
      respuesta: VentasDeUnArticulo[];
    };
    /** La responde Contabilidad: el gasto y lo pasado de un mes. Con Contabilidad apagada nadie responde. */
    'produccion.gasto_del_mes': { datos: { anio: number; mes: number }; respuesta: GastoDeProduccionDelMes };
  }
}
