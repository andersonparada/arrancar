import type {
  DebitoDelMes,
  RetencionDelReporte,
  RetencionSinConstancia,
  VentaDeActivoFijo,
  VentaDeCliente,
  VentaDeConcepto,
} from '../../dominio/reportes/filas-de-reportes.js';
import type { RangoDePeriodos } from '../../dominio/reportes/rango-de-periodos.js';

/**
 * Lecturas de los reportes de ventas; RLS limita todo a la empresa de la transacción. Cuentan los documentos vigentes
 * que van en los reportes de la SAT (como el libro), sin los abonos ni la factura especial recibida.
 */
export interface ConsultasDeReportesDeVentas {
  /** Solo los meses con ventas; el caso de uso completa los demás. */
  debitoPorMes(rango: RangoDePeriodos): Promise<DebitoDelMes[]>;
  ventasPorCliente(rango: RangoDePeriodos): Promise<VentaDeCliente[]>;
  ventasPorConcepto(rango: RangoDePeriodos): Promise<VentaDeConcepto[]>;
  ventasDeActivosFijos(rango: RangoDePeriodos): Promise<VentaDeActivoFijo[]>;
  /** Lo vendido sin IVA de cada mes del año (`AAAA-MM-01` a centavos), con las notas de crédito restando. */
  ventasDelAnioPorMes(anio: number): Promise<Map<string, number>>;
}

/** Lecturas de los reportes de retenciones recibidas. */
export interface ConsultasDeReportesDeRetenciones {
  /** Las vigentes aplicadas a los meses del rango, por cliente y mes. */
  retencionesAplicadas(rango: RangoDePeriodos): Promise<RetencionDelReporte[]>;
  /** Las vigentes que el cliente descontó hasta el corte (inclusive) y no tienen constancia. */
  descontadasSinConstancia(corte: string): Promise<RetencionSinConstancia[]>;
}
