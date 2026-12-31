import type { PiezasDeAnulacionDeFactura } from '../aplicacion/apoyo/ventas/con-factura/anulacion-de-la-factura.js';
import type { DependenciasDeTramites } from '../aplicacion/apoyo/ventas/tramites/dependencias-de-tramites.js';

/** Lo que las ventas de control de las pruebas en memoria no tocan: si alguna llegara a la factura, fallaría. */
const SIN_ANULACION_DIRECTA = {
  quienesVendieronOCobraron: async () => [],
  recibosDeLosPagos: async () => new Map(),
  anotarEnRecibos: async () => {},
};

/** Lo de anular una factura del certificador. */
const SIN_TRAMITES = {
  avisoDelPasado: { avisar: async () => {} },
  tramites: {} as DependenciasDeTramites['tramites'],
  anulaciones: {} as DependenciasDeTramites['anulaciones'],
  notasDeDevolucion: {} as DependenciasDeTramites['notasDeDevolucion'],
  notasDeVenta: {} as DependenciasDeTramites['notasDeVenta'],
  facturasDeLasNotas: {} as DependenciasDeTramites['facturasDeLasNotas'],
  unidadDeTrabajo: {} as DependenciasDeTramites['unidadDeTrabajo'],
  ventasCertificadas: {} as DependenciasDeTramites['ventasCertificadas'],
  plazoDeAnulacion: {} as DependenciasDeTramites['plazoDeAnulacion'],
  liberador: {} as DependenciasDeTramites['liberador'],
  documentosDeCartera: {} as DependenciasDeTramites['documentosDeCartera'],
};

export const SIN_CAJA_NI_FACTURAS = {
  rechazadas: {} as never,
  notasRechazadas: {
    deLaVenta: async () => [],
    crear: async () => null,
    deLaNueva: async () => null,
    anotar: async () => {},
  },
  ...SIN_TRAMITES,
  solicitudesDeFactura: { cerrar: async () => null, resolverRechazada: async () => undefined },
  facturaElectronica: { de: async () => null, soloQuedaElXml: async () => false },
  devolucionesDeVenta: { vigentesDeLaVenta: async () => [] },
  anulacionDirecta: SIN_ANULACION_DIRECTA,
  dinero: { saldosAl: async () => ({ efectivoCentavos: 0, chequesCentavos: 0 }) },
  certificaciones: {} as PiezasDeAnulacionDeFactura['certificaciones'],
  facturas: {} as PiezasDeAnulacionDeFactura['facturas'],
  moduloDeFacturas: {} as PiezasDeAnulacionDeFactura['moduloDeFacturas'],
};
