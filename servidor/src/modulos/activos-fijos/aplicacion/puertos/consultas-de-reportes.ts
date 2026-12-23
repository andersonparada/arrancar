import type { CuotaParaReporte } from '../../dominio/reportes/totales-de-cuotas.js';
import type { EstadoDeActivo, TipoDeRegistro } from '../../dominio/tipos-de-activo.js';

/** Un mes cerrado como fecha de corte de un reporte: su período (`aaaa-mm-01`) y su último día. */
export interface CorteDeReporte {
  periodo: string;
  ultimoDia: string;
  /** El último mes (`aaaa-mm-01`) cuya depreciación cuenta; sin él, `periodo`. */
  cuotasHasta?: string;
}

/** Con qué fecha cuenta cada costo al corte: la suya (reportes) o la de su partida contable (cuadratura con Contabilidad). */
export type FechasDeCostos = 'del_costo' | 'del_asiento';

/** Qué activos trae un reporte. Sin `corte` se ve el estado de hoy, con todo lo depreciado hasta el último cierre. */
export interface CriteriosDeActivos {
  corte: CorteDeReporte | null;
  claseId?: string;
  localidadId?: string;
  departamentoId?: string;
  estado?: EstadoDeActivo;
  tiposDeRegistro?: readonly TipoDeRegistro[];
  /** Parte del nombre del responsable (texto) o su usuario. */
  responsable?: string;
  responsableUsuarioId?: string;
  /** Por omisión `del_costo`. */
  fechasDeCostos?: FechasDeCostos;
}

/** Un activo con las cifras de sus dos libros al corte, en centavos, y todo lo que piden los reportes. */
export interface FilaDeActivoParaReporte {
  id: string;
  codigo: string;
  descripcion: string;
  claseId: string;
  claseNombre: string;
  tipoDeRegistro: TipoDeRegistro;
  estado: EstadoDeActivo;
  marca: string | null;
  modelo: string | null;
  numeroDeSerie: string | null;
  placa: string | null;
  cantidad: number;
  enBodega: boolean;
  ocioso: boolean;
  altaConjuntaId: string | null;
  fechaDeAdquisicion: string;
  fechaDeInicioDeUso: string | null;
  fechaDeBaja: string | null;
  documentoDeOrigen: string | null;
  proveedor: string | null;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  responsable: string | null;
  responsableUsuarioId: string | null;
  valorResidualCentavos: number;
  costoCentavos: number;
  baseFiscalCentavos: number;
  acumuladaContableCentavos: number;
  acumuladaFiscalCentavos: number;
  /** Desde cuándo está en la bodega de activos (último traslado a ella, o la disponibilidad). */
  enBodegaDesde: string;
  /** La fecha del último traslado vigente: desde cuándo está a cargo de quien lo tiene. */
  ultimoTraslado: string | null;
}

export const TIPOS_DE_MOVIMIENTO = [
  'alta',
  'costo',
  'mejora',
  'cambio_de_matricula',
  'traslado',
  'baja',
  'venta',
] as const;
export type TipoDeMovimiento = (typeof TIPOS_DE_MOVIMIENTO)[number];

/** Algo que le pasó a un activo en el período (A1): lo que se mueve va en `montoCentavos`; la baja y la venta, además, sus resultados. */
export interface MovimientoDeActivo {
  tipo: TipoDeMovimiento;
  fecha: string;
  activoId: string;
  codigo: string;
  descripcion: string;
  detalle: string;
  montoCentavos: number | null;
  costoFiscalCentavos: number | null;
  precioCentavos: number | null;
  resultadoContableCentavos: number | null;
  resultadoFiscalCentavos: number | null;
}

/** Las lecturas de los reportes (§13). La seguridad por empresa (RLS) limita lo que se ve. */
export interface PeriodoDeMovimientos {
  desde: string;
  hasta: string;
  fechaDeInicio: string | null;
}

export interface ConsultasDeReportes {
  activos(criterios: CriteriosDeActivos): Promise<FilaDeActivoParaReporte[]>;
  /** Las cuotas vigentes de los meses `desde` a `hasta` (ambos `aaaa-mm-01`), del libro pedido o de los dos. */
  cuotas(periodos: { desde: string; hasta: string }, libro?: 'contable' | 'fiscal'): Promise<CuotaParaReporte[]>;
  /**
   * Con `fechaDeInicio`, el alta y los costos de una compra anterior al inicio de la empresa cuentan desde ese día (su
   * detalle dice la fecha de la factura): antes no hay meses que informar.
   */
  movimientos(periodo: PeriodoDeMovimientos, tipo?: TipoDeMovimiento): Promise<MovimientoDeActivo[]>;
  /** El régimen de ISR con que se cerró el mes, o `null` si el cierre no lo supo. */
  regimenDelCierre(periodo: string): Promise<string | null>;
  /** El mes (`aaaa-mm-01`) en que se cargaron los saldos iniciales (el de su fecha de corte), o `null` si no hay. */
  mesDeLaCargaInicial(): Promise<string | null>;
}
