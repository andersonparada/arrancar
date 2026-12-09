import type { FormaDeRetiro } from '../../dominio/retiros.js';
import type { AvisoDelReporteDto, ConversionAlCorteDto, EquivalenteDeFilaDto } from './saldos-al-corte.dto.js';

/** Un retiro de efectivo abierto al corte (R10). */
export interface FilaDeRetiroPorLiquidarDto {
  id: string;
  numero: string;
  forma: FormaDeRetiro;
  /** El número del cheque o de la nota de Bancos. */
  documento: number;
  cuentaBancariaId: string;
  fecha: string;
  custodio: string;
  monto: string;
  /** Lo pagado en efectivo hasta el corte. */
  pagado: string;
  /** Lo que el custodio tenía sin usar al corte. */
  disponible: string;
  diasAbierto: number;
  /** El retiro es de un mes anterior al del corte: el aviso de fin de mes. */
  deMesAnterior: boolean;
}

/** R10: el efectivo en manos de custodios al corte. */
export interface ReporteDeRetirosPorLiquidarDto {
  corte: string;
  filas: FilaDeRetiroPorLiquidarDto[];
  total: { cantidad: number; monto: string; pagado: string; disponible: string };
  leyendas: string[];
}

/** Una nota de débito marcada para Cuentas por pagar con algo por aplicar al corte (R11). */
export interface FilaDeNotaSinAplicarDto extends EquivalenteDeFilaDto {
  movimientoId: string;
  cuentaBancariaId: string;
  cuenta: string;
  /** La moneda de la cuenta: `monto`, `aplicado` y `disponible` están en ella. */
  moneda: string;
  fecha: string;
  numero: number | null;
  referencia: string | null;
  monto: string;
  aplicado: string;
  disponible: string;
  diasSinAplicar: number;
  conciliada: boolean;
}

/** El total de las notas de una moneda extranjera, en ella y en quetzales al tipo del corte (nulo sin tipo). */
export interface TotalDeNotasEnMonedaDto {
  moneda: string;
  cantidad: number;
  monto: string;
  aplicado: string;
  disponible: string;
  conversion: ConversionAlCorteDto;
  disponibleEnQuetzales: string | null;
}

/**
 * R11: el saldo de la transitoria «Pagos a proveedores por aplicar» al corte. `total` es solo el de las notas en quetzales
 * (el de la transitoria); cada moneda extranjera tiene el suyo en `extranjeras`.
 */
export interface ReporteDeNotasSinAplicarDto {
  corte: string;
  filas: FilaDeNotaSinAplicarDto[];
  total: { cantidad: number; monto: string; aplicado: string; disponible: string };
  extranjeras: TotalDeNotasEnMonedaDto[];
  avisos: AvisoDelReporteDto[];
  leyendas: string[];
}
