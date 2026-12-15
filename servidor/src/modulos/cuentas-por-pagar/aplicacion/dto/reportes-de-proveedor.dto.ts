import type { HechoDelEstado, PresentacionDelEstado } from '../../dominio/estado-de-cuenta.js';
import type { TramoDePrescripcion } from '../../dominio/prescripcion-de-saldos.js';
import type { AvisoDelReporteDto, ConversionAlCorteDto, EquivalenteDeFilaDto } from './saldos-al-corte.dto.js';

/** El proveedor de un estado de cuenta. */
export interface ProveedorDelReporteDto {
  id: string;
  nombre: string;
  nit: string | null;
}

/** Una línea de R3; `cargo`, `abono` y `saldo` van nulos donde no aplican (en una línea anulada no hay saldo). */
export interface LineaDelEstadoDto {
  fecha: string;
  hecho: HechoDelEstado | 'retencion';
  documentoId: string | null;
  concepto: string;
  /** Solo en la presentación interna, en los documentos. */
  total: string | null;
  retenciones: string | null;
  /** Solo en un saldo inicial: lo pagado o rebajado antes de la fecha de inicio. */
  anterioresAlInicio: string | null;
  cargo: string | null;
  abono: string | null;
  saldo: string | null;
  /** Anulada dentro del mismo rango: sale en gris y no suma. */
  anulada: boolean;
}

export interface TotalesDelEstadoDto {
  saldoAnterior: string;
  cargos: string;
  abonos: string;
  saldoFinal: string;
}

export interface EstadoDeCuentaDto {
  proveedor: ProveedorDelReporteDto;
  /** La moneda de este estado de cuenta: todos sus montos están en ella (hay uno por moneda). */
  moneda: string;
  /** Las monedas en que el proveedor tiene documentos al día `hasta` (siempre incluye GTQ): un estado de cuenta por cada una. */
  monedasDelProveedor: string[];
  /** En moneda extranjera: el tipo de la fecha `hasta` y el saldo final en quetzales a ese tipo (nulo sin tipo). */
  equivalente?: { conversion: ConversionAlCorteDto; saldoFinalEnQuetzales: string | null };
  presentacion: PresentacionDelEstado;
  desde: string;
  hasta: string;
  lineas: LineaDelEstadoDto[];
  totales: TotalesDelEstadoDto;
  /** Solo en la presentación interna: lo comprometido (cheques posfechados) y lo disponible al día `hasta`. */
  alCorte?: { comprometido: string; disponible: string };
  avisos: AvisoDelReporteDto[];
  leyendas: string[];
}

/** Una nota con saldo a favor en R4, con su antigüedad y su posible prescripción. */
export interface FilaDeSaldoAFavorDto extends EquivalenteDeFilaDto {
  id: string;
  proveedorId: string;
  proveedorNombre: string;
  proveedorNit: string | null;
  serie: string | null;
  numero: string;
  /** La moneda de la nota: sus montos están en ella. */
  moneda: string;
  fechaEmision: string;
  base: string;
  aplicado: string;
  ajustado: string;
  reintegrado: string;
  saldoLibre: string;
  ultimoMovimiento: string;
  aniosDesdeElUltimoMovimiento: number;
  tramo: TramoDePrescripcion;
  posiblePrescripcionDesde: string;
  posiblementePrescrito: boolean;
  enContrasena: boolean;
}

/** Los totales de R4 de una moneda. */
export interface TotalesDeSaldosAFavorDto {
  totalesPorTramo: Record<TramoDePrescripcion, string>;
  total: string;
  /** Lo que ya pasó el plazo: aparte, «consulte a su contador». */
  posiblementePrescrito: { cantidad: number; total: string };
}

/** Los totales de R4 de una moneda extranjera, con el total en quetzales al tipo del corte (nulo sin tipo). */
export interface SaldosAFavorEnMonedaDto extends TotalesDeSaldosAFavorDto {
  moneda: string;
  conversion: ConversionAlCorteDto;
  totalEnQuetzales: string | null;
}

/**
 * R4. Las filas llevan su moneda; `totalesPorTramo`, `total` y `posiblementePrescrito` son los de las notas en quetzales
 * y cada moneda extranjera con notas tiene sus totales en `extranjeras` (nunca se suma una moneda con otra).
 */
export interface ReporteDeSaldosAFavorDto extends TotalesDeSaldosAFavorDto {
  corte: string;
  fechaDeInicio: string | null;
  filas: FilaDeSaldoAFavorDto[];
  extranjeras: SaldosAFavorEnMonedaDto[];
  avisos: AvisoDelReporteDto[];
  leyendas: string[];
}

/** Una contraseña vigente con saldo en R5. */
export interface FilaDeContrasenaPorPagarDto extends EquivalenteDeFilaDto {
  id: string;
  numero: string;
  proveedorId: string;
  proveedorNombre: string;
  /** La moneda de la contraseña: sus montos están en ella. */
  moneda: string;
  fecha: string;
  pagoPrometido: string;
  /** Los días que lleva vencido el pago prometido (cero si todavía no vence). */
  diasDeAtraso: number;
  vence: string | null;
  documentosConSaldo: number;
  saldo: string;
  /** Lo que ya se puede pagar. */
  autorizado: string;
  sinAutorizar: string;
  comprometido: string;
  impresa: boolean;
}

/** Las sumas de R5 de una moneda. */
export interface TotalesDeContrasenasDto {
  cantidad: number;
  saldo: string;
  autorizado: string;
  sinAutorizar: string;
}

/** Las sumas de una moneda extranjera, con el saldo en quetzales al tipo de hoy (nulo sin tipo). */
export interface ContrasenasEnMonedaDto extends TotalesDeContrasenasDto {
  moneda: string;
  conversion: ConversionAlCorteDto;
  saldoEnQuetzales: string | null;
}

/** R5. `totales` es el de las contraseñas en quetzales; cada moneda extranjera tiene el suyo en `extranjeras`. */
export interface ReporteDeContrasenasPorPagarDto {
  hoy: string;
  pagoPrometidoHasta: string;
  filas: FilaDeContrasenaPorPagarDto[];
  totales: TotalesDeContrasenasDto;
  extranjeras: ContrasenasEnMonedaDto[];
  avisos: AvisoDelReporteDto[];
}
