import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CorreccionDePesoDelReporte } from '../../../core/contratos/produccion-correcciones.contratos.js';
import type { EstadoDeFactura } from '../../dominio/factura-del-faltante.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';

/** Un renglón de existencias valuadas: cantidad en diezmilésimas, costo unitario en millonésimas y valor en centavos. */
export interface RenglonValuado {
  articuloCodigo: string;
  articuloNombre: string;
  tipoDeInventario: TipoDeInventario;
  categoriaNombre: string;
  bodegaNombre: string;
  /** Lo que salió de la bodega en un traslado y no se recibió: viaja y sigue en el valor del artículo. */
  enTransito: boolean;
  cantidad: bigint;
  costoUnitario: bigint;
  valor: bigint;
}

export interface FiltrosDeExistenciasValuadas {
  corte: string;
  bodegaId?: string;
  tipoDeInventario?: TipoDeInventario;
  categoriaId?: string;
}

/** Las existencias valuadas de un mes cerrado (su foto) o a otra fecha (de los movimientos). La RLS pone el alcance. */
export interface LecturasDeExistenciasValuadas {
  alCierre(periodo: string, filtros: FiltrosDeExistenciasValuadas): Promise<RenglonValuado[]>;
  /** Con `conTransito`, también lo que iba en tránsito entre bodegas (solo para quien ve todas). */
  alCorte(filtros: FiltrosDeExistenciasValuadas, conTransito: boolean): Promise<RenglonValuado[]>;
}

export interface LoteAlVencer {
  articuloCodigo: string;
  articuloNombre: string;
  loteCodigo: string;
  vencimiento: string;
  bodegaNombre: string;
  cantidad: bigint;
}

export interface LecturasDeVencimientos {
  /** Lotes con existencia que vencen hasta `hasta` (o ya vencieron), de las bodegas que el usuario ve. */
  lotesQueVencenHasta(hasta: string, bodegaId?: string): Promise<LoteAlVencer[]>;
}

export interface FiltrosDePeriodo {
  desde: string;
  hasta: string;
  bodegaId?: string;
}

/** Lo que un artículo hizo en el período: sus existencias al inicio y al final, lo que salió y su último movimiento. */
export interface MovimientoDeRotacion {
  articuloCodigo: string;
  articuloNombre: string;
  tipoDeInventario: TipoDeInventario;
  existenciaInicial: bigint;
  existenciaFinal: bigint;
  salidas: bigint;
  /** Centavos, en positivo. */
  costoDeLasSalidas: bigint;
  ultimoMovimiento: string | null;
}

export interface FiltrosDeRotacionALeer extends FiltrosDePeriodo {
  /**
   * Las mitades de los traslados entre bodegas mueven la existencia de cada bodega, pero no la de la empresa: se cuentan
   * al mirar una bodega (o solo las que el usuario ve) y no al mirar toda la empresa.
   */
  conTraslados: boolean;
}

export interface LecturasDeRotacion {
  movimientosDelPeriodo(filtros: FiltrosDeRotacionALeer): Promise<MovimientoDeRotacion[]>;
}

export interface ConsumoPorDestino {
  destino: string;
  conceptoNombre: string | null;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  documentos: number;
  renglones: number;
  /** Centavos, en positivo. */
  costo: bigint;
}

export interface LecturasDeConsumos {
  consumosPorDestino(filtros: FiltrosDePeriodo): Promise<ConsumoPorDestino[]>;
}

export interface LineaDeAjusteDelReporte {
  numeroDeAjuste: number;
  fecha: string;
  estado: string;
  bodegaNombre: string;
  articuloCodigo: string;
  articuloNombre: string;
  causa: string;
  /** Con signo: negativa es faltante, positiva es sobrante. */
  cantidad: bigint;
  tieneSoporte: boolean;
  requiereFactura: boolean;
  factura: EstadoDeFactura;
  /** «A-123»; vacío si la línea no tiene factura anotada. */
  facturaNumero: string;
  origen: string;
  /** Quien aprobó; nulo si nadie lo ha aprobado. */
  aprobadoPorNombre: string | null;
  /** Una sola persona anuló y autorizó la venta (solo en los ajustes por venta anulada). */
  autoaprobada: boolean;
  aprobadoPorElDueno: boolean;
  /** Centavos de IVA de la merma normal de un perecedero sin acta; nulo o ausente si no hay nada que confirmar. */
  ivaPorConfirmar?: bigint | null;
}

export interface LecturasDeAjustesDelReporte {
  lineasDeAjustes(filtros: FiltrosDePeriodo): Promise<LineaDeAjusteDelReporte[]>;
}

/** Las revisiones del cuadre del kardex: cada diferencia dice a cuál pertenece. */
export const REVISIONES_DEL_CUADRE = {
  existencias: 'Existencias contra la suma de movimientos',
  saldos: 'Saldos del artículo contra su último movimiento',
  capas: 'Capas contra el saldo',
  transito: 'Existencias más tránsito contra el saldo',
} as const;

export interface DiferenciaDelCuadre {
  revision: string;
  articuloCodigo: string;
  articuloNombre: string;
  bodegaNombre: string | null;
  loteCodigo: string | null;
  esperado: string;
  encontrado: string;
}

/** Lo que no cuadra entre las cachés y el kardex; vacío si todo está bien. Lee toda la empresa. */
export interface LecturasDeCuadre {
  diferencias(): Promise<DiferenciaDelCuadre[]>;
}

/** Un artículo con su cantidad y su valor al inicio de un año (saldos iniciales cargados con fecha de ese año). */
export interface SaldoInicialDelAnio {
  articuloCodigo: string;
  articuloNombre: string;
  tipoDeInventario: TipoDeInventario;
  cantidad: bigint;
  valor: bigint;
}

/** Una línea del libro de compras marcada como inventario, emitida hasta el corte y sin recepción vigente a esa fecha. */
export interface LineaEnTransito {
  documento: string;
  fechaDeEmision: string;
  proveedor: string;
  descripcion: string;
  /** Centavos. */
  costo: bigint;
}

export interface AutorizacionDelLibroVigente {
  numeroDeAutorizacion: string;
  fechaDeAutorizacion: string;
  folioDesde: number;
  folioHasta: number;
}

/** Lo que el reporte semestral y el detalle del Libro de inventarios leen además de los cierres. */
export interface LecturasDeLibroYSemestral {
  saldosInicialesDelAnio(anio: number): Promise<SaldoInicialDelAnio[]>;
  /** Mercadería en tránsito (V-4): compras del libro marcadas como inventario y aún sin recibir al corte. */
  comprasEnTransito(fin: string): Promise<LineaEnTransito[]>;
  /** La autorización más reciente de la fecha o anterior, o `null` si no hay ninguna registrada. */
  autorizacionVigenteAl(fecha: string): Promise<AutorizacionDelLibroVigente | null>;
}

/** Un conteo por su número y su fecha. */
export interface ConteoDelReporte {
  numero: number;
  fecha: string;
}

/** Lo que faltó de un artículo en un conteo cerrado, con lo vendido desde el conteo anterior (INV-MERMA §9). */
export interface FaltanteEnConteo {
  bodegaNombre: string;
  articuloCodigo: string;
  articuloNombre: string;
  unidadNombre: string;
  conteo: ConteoDelReporte;
  /** Nulo si no hay un conteo anterior que sirva. */
  anterior: ConteoDelReporte | null;
  /** Diezmilésimas de la unidad base. */
  vendido: bigint;
  /** Neto de los lotes, nunca negativo. */
  falto: bigint;
  /** Nulo si el conteo no dejó ajuste. */
  estadoDelAjuste: string | null;
  /** Centavos; nulo hasta que el ajuste se aprueba. */
  costo: bigint | null;
}

export interface LecturasDeFaltantesEnConteos {
  faltantesEnConteos(filtros: FiltrosDePeriodo): Promise<FaltanteEnConteo[]>;
}

export interface CorreccionesDePesoDelPeriodo {
  delPeriodo(
    operador: Operador,
    periodo: { desde: string; hasta: string; paraExportar?: boolean },
  ): Promise<CorreccionDePesoDelReporte[]>;
}
