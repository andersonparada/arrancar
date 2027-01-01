/**
 * D3: lo que Contabilidad sabe del IVA de las ventas sin factura, y lo que Ventas y cobros le contesta al cerrar un mes.
 */
import './mediador.contratos.js';

/** Lo que una partida movió en las cuentas de «IVA pendiente de documentar». */
export interface MovimientoDeVentasSinFactura {
  fecha: string;
  numero: number | null;
  glosa: string;
  /** Lo acreditado menos lo debitado. */
  montoCentavos: number;
  /** El documento de Ventas y cobros o del Libro de ventas que la originó; nulo si no viene de uno. */
  documentoId: string | null;
  deVenta: boolean;
}

export interface RegistroSinPartidaDeVentas {
  /** La venta, la devolución o la factura que no se pudo contabilizar. */
  documentoId: string;
  /** Es de algo que Contabilidad todavía no registra solo. */
  sinRegla: boolean;
}

export interface VentasSinFacturaEnContabilidad {
  /** «2.1.30 IVA pendiente de documentar»; nula si nunca se enlazó. */
  cuenta: string | null;
  movimientos: MovimientoDeVentasSinFactura[];
  conError: RegistroSinPartidaDeVentas[];
}

export interface VentasSinFacturaAlCorte {
  /** Falso si quien pregunta no ve todas las cajas: no se cuenta ni se compara. */
  completo: boolean;
  cuantas: number;
  ivaCentavos: number;
  conLibro: boolean;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'contabilidad.ventas_sin_factura': {
      datos: Record<string, never>;
      respuesta: VentasSinFacturaEnContabilidad;
    };
    'cuentas-por-cobrar.ventas_sin_factura_al_corte': {
      datos: { hasta: string };
      respuesta: VentasSinFacturaAlCorte;
    };
  }
}
