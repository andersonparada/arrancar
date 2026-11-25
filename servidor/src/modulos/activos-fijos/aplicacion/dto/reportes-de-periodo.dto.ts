import type { TipoDeMovimiento } from '../puertos/consultas-de-reportes.js';

export interface FilaDeCuotasDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  periodo: string;
  contable: string;
  fiscal: string;
  ocioso: boolean;
}

export interface TotalDeCuotasDto {
  nombre: string;
  contable: string;
  fiscal: string;
}

/** «Depreciación del período»: cuotas por activo y mes, y totales por clase, localidad y departamento. */
export interface DepreciacionDelPeriodoDto {
  desde: string;
  hasta: string;
  libro: 'contable' | 'fiscal' | 'ambos';
  filas: FilaDeCuotasDto[];
  porClase: TotalDeCuotasDto[];
  porLocalidad: TotalDeCuotasDto[];
  porDepartamento: TotalDeCuotasDto[];
  total: { contable: string; fiscal: string };
  /** La parte de la cuota fiscal que es de bienes ociosos, en línea aparte (V-4). */
  cuotaFiscalDeBienesOciosos: string;
}

export interface MovimientoDto {
  tipo: TipoDeMovimiento;
  fecha: string;
  activoId: string;
  codigo: string;
  descripcion: string;
  detalle: string;
  monto: string | null;
  costoFiscal: string | null;
  precio: string | null;
  resultadoContable: string | null;
  resultadoFiscal: string | null;
}

/** «Movimientos del período» (A1): insumo de la declaración de ganancias de capital. */
export interface MovimientosDelPeriodoDto {
  desde: string;
  hasta: string;
  filas: MovimientoDto[];
}
