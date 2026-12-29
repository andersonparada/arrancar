import type { PiezasDeAnulacionDeFactura } from '../aplicacion/apoyo/ventas/con-factura/anulacion-de-la-factura.js';

/** Lo que las ventas de control de las pruebas en memoria no tocan: si alguna llegara a la factura, fallaría. */
const SIN_ANULACION_DIRECTA = {
  quienesVendieronOCobraron: async () => [],
  recibosDeLosPagos: async () => new Map(),
  anotarEnRecibos: async () => {},
};

export const SIN_CAJA_NI_FACTURAS = {
  solicitudesDeFactura: { cerrar: async () => null },
  facturaElectronica: { de: async () => null },
  devolucionesDeVenta: { vigentesDeLaVenta: async () => [] },
  anulacionDirecta: SIN_ANULACION_DIRECTA,
  dinero: { saldosAl: async () => ({ efectivoCentavos: 0, chequesCentavos: 0 }) },
  certificaciones: {} as PiezasDeAnulacionDeFactura['certificaciones'],
  facturas: {} as PiezasDeAnulacionDeFactura['facturas'],
  moduloDeFacturas: {} as PiezasDeAnulacionDeFactura['moduloDeFacturas'],
};
