import type { DestinoDelDineroDeUnCobro } from './cuentas-por-cobrar.contratos.js';

/** Lo que vuelve de una línea, para que Contabilidad elija la cuenta de ingresos. */
export interface LineaDevueltaDeUnaVenta {
  conceptoDeIngresoId: string | null;
  tipo: string;
  claseFiscal: string;
  totalCentavos: number;
  /** El IVA que rebaja, ya calculado contra lo que queda de la venta (D6); Contabilidad no lo recalcula. */
  ivaCentavos?: number;
}

/** La devolución de parte (o todo) de una venta. */
export interface DevolucionDeVentaRegistrada {
  empresaId: string;
  devolucionId: string;
  ventaId: string;
  clase: 'formal' | 'control';
  fecha: string;
  clienteId: string | null;
  inscrita: boolean;
  regimenIva: string | null;
  /** La de la venta que se devuelve. */
  condicion: 'contado' | 'credito' | 'mixto';
  totalCentavos: number;
  lineas: LineaDevueltaDeUnaVenta[];
  /** Sin nota de crédito (no se pudo): el libro no bajó y el valor queda por regularizar. */
  porRegularizar?: boolean;
  /** El dinero que salió sin pasar por la cartera de clientes; nulo si no salió así. */
  directo: { montoCentavos: number; destinoDelDinero: DestinoDelDineroDeUnCobro } | null;
}

export type DevolucionDeVentaAnulada = DevolucionDeVentaRegistrada & { fechaDeAnulacion: string };

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'cuentas-por-cobrar.devolucion_de_venta_registrada': DevolucionDeVentaRegistrada;
    'cuentas-por-cobrar.devolucion_de_venta_anulada': DevolucionDeVentaAnulada;
  }
}
