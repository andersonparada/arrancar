import type {} from '../eventos/bus-eventos.js';

/** Qué clase de costo pasa a producción: la llave de la cuenta que lo recibe, con su nombre en pantalla. */
export const CLASES_DE_COSTO = {
  manoDeObra: { llave: 'mano_de_obra', nombre: 'Mano de obra' },
  gastosIndirectos: { llave: 'gastos_indirectos', nombre: 'Gastos indirectos' },
} as const;

/** Un movimiento de Inventarios que dejó un lote: lo que se consumió o lo que entró, con su costo en centavos enteros. */
export interface MovimientoDeOrden {
  movimientoId: string;
  tipo: 'consumo' | 'entrada';
  costoCentavos: number;
  /** A la cuenta de inventario de este tipo: el del artículo consumido o el del producto que entró. */
  tipoDeInventario: string;
}

export interface DatosDeOrdenTerminada {
  empresaId: string;
  ordenId: string;
  fecha: string;
  numero: number;
  movimientos: MovimientoDeOrden[];
  manoDeObraCentavos: number;
  gastosIndirectosCentavos: number;
}

export interface DatosDeOrdenAnulada {
  empresaId: string;
  ordenId: string;
  fecha: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'produccion.orden_terminada': DatosDeOrdenTerminada;
    'produccion.orden_anulada': DatosDeOrdenAnulada;
  }
}
