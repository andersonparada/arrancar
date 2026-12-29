import type { EdicionNiif, Marco } from '../../dominio/marcos/marco.js';

/*
 * Los estados financieros (`docs/modulos/diseno-contabilidad.md` §12). El dinero viaja como texto con dos decimales. En
 * el balance el activo, el pasivo y el patrimonio se muestran positivos en su saldo natural; en el estado de
 * resultados los ingresos son positivos y los costos y gastos, negativos (su efecto en el resultado).
 */

/** Quienes firman los estados y el Libro de Inventarios (C. Com. art. 374), tal como están en el inicio. */
export interface FirmantesDto {
  representante: string | null;
  contador: string | null;
  registroDelContador: string | null;
}

/** Lo que llevan todos los estados: el marco del ejercicio con su rótulo y los espacios de firma. */
export interface EncabezadoDeEstadoDto {
  ejercicio: number;
  marco: Marco;
  edicion: EdicionNiif | null;
  /** «Preparados sobre base fiscal» o «…NIIF para las Pymes (IASB), edición <año>». */
  rotulo: string;
  firmantes: FirmantesDto;
}

/** El importe del período y el del período comparado (un año antes). */
export interface ParDeImportesDto {
  actual: string;
  anterior: string;
}

export interface FilaComparativaDto extends ParDeImportesDto {
  clave: string;
  nombre: string;
}

export interface SeccionComparativaDto extends ParDeImportesDto {
  clave: string;
  nombre: string;
  filas: FilaComparativaDto[];
}

/** Un renglón de un estado, ya en el orden en que se lee. Los títulos no llevan importes. */
export interface RenglonDeEstadoDto {
  clave: string;
  nombre: string;
  tipo: 'titulo' | 'rubro' | 'total';
  actual: string | null;
  anterior: string | null;
}

export interface BalanceGeneralDto extends EncabezadoDeEstadoDto {
  corte: string;
  corteAnterior: string;
  secciones: SeccionComparativaDto[];
  totalActivo: ParDeImportesDto;
  totalPasivo: ParDeImportesDto;
  totalPatrimonio: ParDeImportesDto;
  /** El activo iguala al pasivo más el patrimonio en el corte y en el comparativo. */
  cuadra: boolean;
  /** Lo que hay que revisar junto a las cifras: rubros de activo o de pasivo con el saldo al revés. */
  notas: string[];
  renglones: RenglonDeEstadoDto[];
}

export interface EstadoDeResultadosDto extends EncabezadoDeEstadoDto {
  desde: string;
  hasta: string;
  desdeAnterior: string;
  hastaAnterior: string;
  secciones: SeccionComparativaDto[];
  /** Utilidad bruta, de operación, antes del ISR y neta. */
  utilidades: FilaComparativaDto[];
  /** Lo que hay que leer junto a las cifras (hoy, lo que trajo una apertura a mitad de año). */
  notas: string[];
  renglones: RenglonDeEstadoDto[];
}

export interface FlujoDeEfectivoDto extends EncabezadoDeEstadoDto {
  desde: string;
  hasta: string;
  desdeAnterior: string;
  hastaAnterior: string;
  operacion: SeccionComparativaDto;
  inversion: SeccionComparativaDto;
  financiamiento: SeccionComparativaDto;
  /** Cambio de las cuentas de balance sin clase de flujo; debe ser cero. */
  sinClasificar: ParDeImportesDto;
  variacionDelEfectivo: ParDeImportesDto;
  efectivoAlInicio: ParDeImportesDto;
  efectivoAlFinal: ParDeImportesDto;
  notas: string[];
  /** La variación que arma el método es la que tuvieron las cuentas de efectivo, en el período y en el comparativo. */
  cuadra: boolean;
  renglones: RenglonDeEstadoDto[];
}

export interface FilaDeCambiosEnElPatrimonioDto {
  clave: string;
  nombre: string;
  inicial: string;
  variacion: string;
  final: string;
}

export interface CambiosEnElPatrimonioDto extends EncabezadoDeEstadoDto {
  desde: string;
  hasta: string;
  filas: FilaDeCambiosEnElPatrimonioDto[];
  total: Omit<FilaDeCambiosEnElPatrimonioDto, 'clave' | 'nombre'>;
  notas: string[];
}

export interface LineaDeInventarioDto {
  /** Nulo en las líneas que arma el sistema (el resultado sin cerrar). */
  cuentaId: string | null;
  codigo: string | null;
  nombre: string;
  rubro: string | null;
  importe: string;
}

export interface GrupoDeInventarioDto {
  clave: 'activo' | 'pasivo' | 'patrimonio';
  nombre: string;
  lineas: LineaDeInventarioDto[];
  total: string;
}

export interface InventarioDto {
  fecha: string;
  grupos: GrupoDeInventarioDto[];
  cuadra: boolean;
}

/** El Libro de Inventarios de un ejercicio: el inventario inicial (si el ejercicio es el del inicio) y el balance detallado. */
export interface LibroDeInventariosDto extends EncabezadoDeEstadoDto {
  /** La fecha de inicio de la contabilidad. */
  fechaDeInicio: string | null;
  inventarioInicial: InventarioDto | null;
  balanceDetallado: InventarioDto;
}
