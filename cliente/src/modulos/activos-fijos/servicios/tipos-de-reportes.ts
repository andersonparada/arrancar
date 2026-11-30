/** Lo que responden los reportes de libros y de período (espejo de los DTO del servidor; el dinero viaja como texto). */

export type TipoDeRegistro = 'activo' | 'bien_de_control' | 'de_terceros';
export type EstadoDeActivo = 'en_construccion' | 'en_uso' | 'dado_de_baja';

export interface SumasDeLibros {
  costo: string;
  depreciacionAcumuladaContable: string;
  valorEnLibros: string;
  baseFiscal: string;
  depreciacionAcumuladaFiscal: string;
  valorFiscalPorDepreciar: string;
}

export interface FilaDeRegistro extends SumasDeLibros {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  estado: EstadoDeActivo;
  fechaDeAdquisicion: string;
  fechaDeInicioDeUso: string | null;
  documentoDeOrigen: string | null;
  proveedor: string | null;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  responsable: string | null;
}

export interface RegistroDeActivos {
  corte: string;
  filas: FilaDeRegistro[];
  totalesPorClase: (SumasDeLibros & { clase: string })[];
  total: SumasDeLibros;
}

export interface FilaDelCuadro {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  valorEnLibros: string;
  valorFiscalPorDepreciar: string;
  diferenciaTemporaria: string;
}

export interface IsrDelCuadro {
  depreciacionFiscalDelAnio: string;
  cuotaFiscalDeBienesOciosos: string;
  /** `null` si diciembre del año anterior no está cerrado. */
  activoNetoContableDelAnioAnterior: string | null;
  cierreDelAnioAnterior: string;
}

export interface CuadroFiscalYContable {
  corte: string;
  anio: number;
  filas: FilaDelCuadro[];
  total: Pick<FilaDelCuadro, 'valorEnLibros' | 'valorFiscalPorDepreciar' | 'diferenciaTemporaria'>;
  isr: IsrDelCuadro | null;
}

export interface FilaDeCuotas {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  periodo: string;
  contable: string;
  fiscal: string;
  ocioso: boolean;
}

export interface TotalDeCuotas {
  nombre: string;
  contable: string;
  fiscal: string;
}

export interface DepreciacionDelPeriodo {
  desde: string;
  hasta: string;
  libro: 'contable' | 'fiscal' | 'ambos';
  filas: FilaDeCuotas[];
  porClase: TotalDeCuotas[];
  porLocalidad: TotalDeCuotas[];
  porDepartamento: TotalDeCuotas[];
  total: { contable: string; fiscal: string };
  cuotaFiscalDeBienesOciosos: string;
}

export type TipoDeMovimiento = 'alta' | 'costo' | 'mejora' | 'cambio_de_matricula' | 'traslado' | 'baja' | 'venta';

export interface Movimiento {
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

export interface MovimientosDelPeriodo {
  desde: string;
  hasta: string;
  filas: Movimiento[];
}
