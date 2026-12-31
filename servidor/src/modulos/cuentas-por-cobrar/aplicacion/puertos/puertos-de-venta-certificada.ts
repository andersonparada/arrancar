import type { ReceptorDeLaVenta } from '../../dominio/receptor-de-factura.js';
import type { VentaPorReemitir } from '../../dominio/reemision-de-factura.js';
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

/** Lo que se toca de una venta al volver a pedir su factura. */
export interface VentasQueSeReemiten {
  /** `for update`; `null` si no existe o no se ve. */
  tomarParaReemitir(ventaId: string): Promise<VentaPorReemitir | null>;
  /** Queda por certificar, con el receptor corregido si se da. */
  volverAPorCertificar(ventaId: string, receptor: ReceptorDeLaVenta | null): Promise<void>;
}

/** La venta certificada con su certificación, para sustituir la que la SAT rechazó. */
export interface VentaCertificadaPorSustituir {
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  cajaId: string;
  totalCentavos: number;
  fechaDeEntrega: string | null;
  /** Ya se cerró sin factura válida. */
  cerradaSinFactura: boolean;
  certificacion: {
    id: string;
    tipoDte: string;
    nitDelEmisor: string;
    solicitudId: string | null;
    estadoSat: string;
    fechaDeEmision: string;
    documentoDeLibroId: string | null;
  } | null;
}

export interface VentasQueSeSustituyen {
  /** `for update`; `null` si no existe o no se ve. */
  tomarParaSustituir(ventaId: string): Promise<VentaCertificadaPorSustituir | null>;
  /** La venta pasa a la sustituta hecha fuera del sistema: queda como una factura transcrita. */
  sustituirPorExterna(ventaId: string, datos: { certificacionId: string; numeroDeFactura: string }): Promise<void>;
  /** La venta pasa a la certificación de la sustituta. */
  sustituirCertificacion(
    ventaId: string,
    datos: Pick<VentaYaCertificada, 'certificacionId' | 'numeroDeFactura'>,
  ): Promise<void>;
}

/** La certificación que hizo el certificador de la empresa (o cuyo XML subió una persona). */
export interface CertificacionDelCertificador {
  /** Sin decirlo, la factura de la venta; la nota de una devolución lo dice. */
  origen?: 'devolucion' | 'nota_de_venta';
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
