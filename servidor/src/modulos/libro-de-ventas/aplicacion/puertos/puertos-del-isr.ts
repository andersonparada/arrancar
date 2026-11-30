import type { DocumentoParaElIsr, EstadoDeLaRetencionDeIsr } from '../../dominio/isr-mensual/clasificacion-del-isr.js';
import type { ClasificacionGuardada } from '../../dominio/isr-mensual/avisos-del-isr.js';

/** Lecturas del ISR mensual; RLS limita todo a la empresa de la transacción. */
export interface ConsultasDelIsr {
  /** Facturas y notas del mes de emisión, vigentes (sin notas de abono ni facturas especiales), con su base sin IVA. */
  documentosParaElIsr(periodo: string): Promise<DocumentoParaElIsr[]>;
  /** La retención de ISR vigente de cada documento que la tenga (esperada, informada o con constancia). */
  retencionesDeIsr(documentoIds: readonly string[]): Promise<Map<string, EstadoDeLaRetencionDeIsr>>;
}

/** Lo que se guarda al marcar el mes como pagado. */
export interface FotoDelPagoDeIsr {
  documentos: Array<ClasificacionGuardada & { base: string }>;
  rentasTotales: string;
  rentasConRetencion: string;
  rentasDePagoDirecto: string;
  impuestoDelPagoDirecto: string;
}

export interface PagoDeIsrMensual {
  id: string;
  periodo: string;
  pagadoEn: string;
  numeroDeFormulario: string | null;
  foto: FotoDelPagoDeIsr;
}

export interface PagoNuevoDeIsr {
  periodo: string;
  pagadoEn: string;
  numeroDeFormulario: string | null;
  foto: FotoDelPagoDeIsr;
}

/** Las marcas de «mes pagado». RLS por empresa. */
export interface RepositorioDePagosDeIsr {
  /** El pago vigente del mes; con `bloquear`, su fila con `for update`. */
  vigenteDe(periodo: string, bloquear: boolean): Promise<PagoDeIsrMensual | null>;
  agregar(empresaId: string, pago: PagoNuevoDeIsr): Promise<PagoDeIsrMensual>;
  anular(pagoId: string, datos: { anuladoPor: string; motivo: string }): Promise<void>;
}

/** El vencimiento del ISR mensual: el décimo día hábil del mes siguiente (calendario del core). */
export interface VencimientosDelIsr {
  /** `periodo` es `AAAA-MM-01`. */
  vencimientoDe(periodo: string): Promise<string>;
}
