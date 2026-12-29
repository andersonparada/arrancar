import type {} from '../eventos/bus-eventos.js';

/** Un movimiento de Inventarios que dejó un lote: lo que se consumió o lo que entró, con su costo en centavos enteros. */
export interface MovimientoDeOrden {
  movimientoId: string;
  tipo: 'consumo' | 'entrada';
  costoCentavos: number;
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
