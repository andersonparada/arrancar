import type { LineaDePagoRealizado, TotalDePagosPorForma } from '../puertos/puertos-de-reportes-de-pagos.js';

/** Lo que suman las líneas de un grupo de pagos. */
export interface SumaDePagosDto {
  lineas: number;
  monto: string;
  retencionDescontada: string;
  /** Monto más retención: lo que los pagos cubren de los documentos. */
  cubre: string;
  /** Lo liquidado en quetzales (el equivalente guardado en cada línea; en quetzales, igual a `monto`). */
  montoEnQuetzales: string;
}

/** Las sumas de una moneda extranjera: vigentes y anulados, en la moneda de los documentos y su equivalente liquidado. */
export interface SumasDePagosEnMonedaDto {
  moneda: string;
  vigentes: SumaDePagosDto;
  anulados: SumaDePagosDto;
}

/** R6: las líneas de los pagos del rango (una por documento pagado) y sus totales. */
export interface ReporteDePagosRealizadosDto {
  desde: string;
  hasta: string;
  filas: LineaDePagoRealizado[];
  /** Todas las líneas que cumplen el filtro. */
  total: number;
  pagina: number;
  limite: number | null;
  totales: {
    /** Por moneda de los documentos, forma y estado. */
    porForma: Array<TotalDePagosPorForma & { cubre: string }>;
    /** Las sumas de los pagos de documentos en quetzales; las de cada moneda extranjera van en `porMoneda`. */
    vigentes: SumaDePagosDto;
    anulados: SumaDePagosDto;
    porMoneda: SumasDePagosEnMonedaDto[];
    /** Lo liquidado en quetzales de todos los pagos vigentes, de todas las monedas (suma de los equivalentes guardados). */
    vigentesEnQuetzales: string;
  };
  leyendas: string[];
}

/** Un cheque posfechado al corte (R7). */
export interface FilaDeChequePosfechadoDto {
  pagoId: string;
  numeroDelPago: string;
  fecha: string;
  diasQueFaltan: number;
  cuenta: string | null;
  numeroDeCheque: string | null;
  proveedorId: string;
  proveedorNombre: string;
  /** La moneda de los cargos que paga; `monto` es lo que sale de la cuenta, siempre en quetzales. */
  monedaDeLosCargos: string;
  monto: string;
  cobrado: boolean;
  /** `mm/aaaa` de la conciliación autorizada que lo marcó cobrado antes de su fecha. */
  cobradoEn: string | null;
}

export interface SumaDeChequesDto {
  cantidad: number;
  monto: string;
}

/** R7: lo entregado y aún no rebajado al corte; el total es el «Comprometido» de R1. */
export interface ReporteDeChequesPosfechadosDto {
  corte: string;
  filas: FilaDeChequePosfechadoDto[];
  totalesPorCuenta: Array<SumaDeChequesDto & { cuentaBancariaId: string | null; cuenta: string | null }>;
  totalesPorSemana: Array<SumaDeChequesDto & { desde: string; hasta: string }>;
  total: SumaDeChequesDto;
  leyendas: string[];
}
