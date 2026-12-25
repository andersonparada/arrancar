/**
 * Órdenes de `libro-de-ventas` para la venta con factura hecha en otro sistema (VCJ-9 corta, ver
 * `docs/modulos/diseno-ventas-y-caja.md`). Las manda Cuentas por cobrar dentro de la transacción de la venta, así que si
 * el libro rechaza algo no queda nada. No piden permiso: lo exige la ruta de la venta.
 */

/** Las facturas que emite quien vende: ni notas, ni recibos, ni la factura especial que emite el comprador. */
export type TipoDteDeUnaVenta = 'FACT' | 'FCAM' | 'FPEQ' | 'FCAP' | 'FARP' | 'FCRP' | 'FPEC' | 'FCPC';

export interface LineaDeFacturaDeUnaVenta {
  conceptoDeIngresoId: string;
  descripcion: string | null;
  /** Con el IVA incluido. */
  totalCentavos: number;
  /** Sin dato, `gravada`. */
  claseFiscal?: 'gravada' | 'exenta' | 'exportacion' | 'no_afecta' | null;
}

/** La factura tal como se transcribe desde la venta. */
export interface FacturaDeUnaVenta {
  tipoDte: TipoDteDeUnaVenta;
  serie: string;
  numero: string;
  autorizacionFel: string;
  /** `AAAA-MM-DD`; no puede ser futura ni anterior al inicio. */
  fechaEmision: string;
  clienteId: string;
  localidadId: string | null;
  lineas: LineaDeFacturaDeUnaVenta[];
}

export interface FacturaDeUnaVentaRegistrada {
  documentoId: string;
  /** Como quedaron guardados (en mayúsculas): la certificación de la venta debe decir lo mismo. */
  serie: string;
  numero: string;
  totalCentavos: number;
  ivaCentavos: number;
  /** Lo que se espera que el cliente retenga de esta factura; 0 si no retiene. */
  retencionesCentavos: number;
  avisos: string[];
}

export interface AnulacionDeFacturaDeUnaVenta {
  documentoId: string;
  /** `fel_anulada_en_la_sat` deja ocupada la factura; `error_de_captura` permite registrarla de nuevo. */
  causa: 'fel_anulada_en_la_sat' | 'error_de_captura';
  motivo: string;
  /** La fecha en que la SAT la anuló; obligatoria con esa causa y sin efecto con la otra. */
  fechaDeAnulacion: string | null;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /** Anota la factura en el libro con destino en la cartera, que crea su único cargo. */
    'libro-de-ventas.registrar_documento': { datos: FacturaDeUnaVenta; respuesta: FacturaDeUnaVentaRegistrada };
    /** Anula la factura que nació de una venta: el único camino, porque desde el libro se rechaza. */
    'libro-de-ventas.anular_documento': {
      datos: AnulacionDeFacturaDeUnaVenta;
      respuesta: { fechaDeAnulacion: string; avisos: string[] };
    };
  }
}

export {};
