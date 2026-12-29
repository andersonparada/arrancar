import type { PagoParaGuardar } from './puertos-de-ventas.js';

/** Un pago de la venta que se certifica. */
export interface PagoDeLaPendiente extends PagoParaGuardar {
  /** Se recibió al tomar la venta; si no, al entregarla. */
  conLaVenta: boolean;
}

/** Lo que de la venta, además de su factura, hace falta para registrarla al certificar. */
export interface VentaPorRegistrarCertificada {
  estadoFiscal: string;
  fecha: string;
  cajaId: string;
  esDirecta: boolean;
  pagos: PagoDeLaPendiente[];
}

export interface VentaYaCertificada {
  certificacionId: string;
  cargoId: string | null;
  fechaDeEmision: string;
  numeroDeFactura: string;
}

export interface VentasQueSeCertifican {
  /** Toma la venta `for update` hasta que termine la transacción; `null` si no existe o no se ve. */
  tomar(ventaId: string): Promise<VentaPorRegistrarCertificada | null>;
  certificar(ventaId: string, datos: VentaYaCertificada): Promise<void>;
  rechazar(ventaId: string): Promise<void>;
}

/** La certificación que hizo el certificador de la empresa (o cuyo XML subió una persona). */
export interface CertificacionDelCertificador {
  empresaId: string;
  solicitudId: string;
  captura: 'automatica' | 'manual';
  verificacion: 'sin_verificar' | 'verificado';
  verificadoEn: Date | null;
  autorizacion: string;
  tipoDte: string;
  serie: string;
  numero: string;
  fechaDeEmision: string;
  emitidoEn: Date;
  certificadoEn: Date;
  codigoDeEstablecimiento: number;
  nitDelEmisor: string;
  nitDelCertificador: string;
  nombreDelCertificador: string | null;
  xmlArchivoId: string;
  documentoDeLibroId: string;
}

export interface CertificacionesDelCertificador {
  registrarDelCertificador(certificacion: CertificacionDelCertificador): Promise<string>;
}
