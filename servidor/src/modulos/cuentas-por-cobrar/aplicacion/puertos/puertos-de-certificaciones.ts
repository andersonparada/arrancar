import type { TipoDteDeUnaVenta } from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';

/** La factura hecha en otro sistema, tal como quedó en el Libro de ventas, con la empresa que la emitió (§25.17). */
export interface CertificacionTranscrita {
  empresaId: string;
  autorizacion: string;
  tipoDte: TipoDteDeUnaVenta | 'NCRE' | 'NABN';
  /** `venta_formal` si no se dice; la nota de una devolución va aparte. */
  origen?: 'venta_formal' | 'devolucion';
  serie: string;
  numero: string;
  fechaDeEmision: string;
  nitDelEmisor: string;
  documentoDeLibroId: string;
}

/** Lo que se anota cuando la SAT tiene anulada la factura. */
export interface AnulacionEnLaSat {
  /** `AAAA-MM-DD`, el día en que la SAT la anuló. */
  fecha: string;
  motivo: string;
}

export interface CertificacionGuardada {
  id: string;
  autorizacion: string;
  tipoDte: string;
  serie: string;
  numero: string;
  fechaDeEmision: string;
  documentoDeLibroId: string | null;
  nitDelEmisor?: string;
  verificacion: string;
  estadoSat: 'vigente' | 'anulado' | 'rechazado';
}

/**
 * Las certificaciones de las ventas con factura transcrita. No hay un «cambiar» general: solo se registran, se anotan
 * como anuladas en la SAT (la factura sigue ocupada) o se descartan por un error de captura (queda libre).
 */
export interface CertificacionesDeVentas {
  /** @returns el id de la certificación. */
  registrar(certificacion: CertificacionTranscrita): Promise<string>;
  buscar(certificacionId: string): Promise<CertificacionGuardada | null>;
  /** @throws CertificacionFelInmutable si ya estaba anulada o descartada, o no se ve. */
  anotarAnulacionEnLaSat(certificacionId: string, anulacion: AnulacionEnLaSat): Promise<void>;
  /** @throws CertificacionFelInmutable si no es de una venta anulada, ya estaba descartada o no se ve. */
  descartar(certificacionId: string): Promise<void>;
}
