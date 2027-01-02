import type { Conciliatoria, CorteDeConciliatorias } from '../../dominio/cierre/conciliatorias.js';
import type { CuentaDelBalance, MovimientoDeCuenta } from '../../dominio/reportes/balance-de-comprobacion.js';
import type { TipoDePartida } from '../../dominio/tipos-de-partida.js';
import type { DiarioDto, HechosSinPartidaDto, PartidasPorOrigenDto } from '../dto/reporte.dto.js';

export interface RangoDeFechas {
  desde: string;
  hasta: string;
  /**
   * Para los libros impresos por período: las partidas del período 13 (con fecha 31 de diciembre) van después de las
   * de diciembre. Cada extremo dice si es el período 13. Sin esto, el rango es solo por fecha.
   */
  porPeriodo?: { desdeEsCierre: boolean; hastaEsCierre: boolean };
}

/** Lo que elige las partidas del Diario, sin la paginación. */
export interface RangoDelDiario extends RangoDeFechas {
  tipo?: TipoDePartida;
}

export interface FiltroDelDiario extends RangoDelDiario {
  pagina: number;
  tamano: number;
}

/** El Diario: las partidas contabilizadas y anuladas del rango, en el orden de V-1 (con la apertura primero). */
export interface ConsultasDelDiario {
  listar(filtro: FiltroDelDiario): Promise<DiarioDto>;
  /** Cuántas líneas traería el rango entero, anuladas incluidas. */
  contarLineas(filtro: RangoDelDiario): Promise<number>;
}

/** Una línea de una partida contabilizada, para el Mayor y el auxiliar por tercero. */
export interface LineaDeLibro {
  cuentaId: string;
  partidaId: string;
  numero: number;
  numeroDeDiario: number | null;
  fecha: string;
  tipo: TipoDePartida;
  glosa: string;
  descripcion: string | null;
  debeCentavos: number;
  haberCentavos: number;
  terceroId: string | null;
  /** El nombre que se puede mostrar (solo lo trae el Mayor). */
  tercero?: string | null;
}

/** Las cuentas y los saldos que cuentan las líneas de las partidas contabilizadas. */
export interface ConsultasDeSaldos {
  /** Todas las cuentas de la empresa, en orden de código. */
  cuentas(): Promise<CuentaDelBalance[]>;
  /**
   * Por cuenta: el saldo inicial al `desde` (todas arrastran todo lo anterior al `desde`; las de resultados quedan
   * en cero solo si su ejercicio ya se cerró, hasta entonces conservan el saldo) y el Debe y el Haber del rango.
   */
  movimientos(datos: {
    rango: RangoDeFechas;
    cuentaIds?: readonly string[];
    /** Las cuentas de resultados, sin las partidas de cierre del rango (así las compara el auxiliar). */
    sinCierreEnResultados?: boolean;
    /** Sin la partida de cierre de ese ejercicio: el balance «antes del cierre». */
    sinCierreDelEjercicio?: number;
  }): Promise<MovimientoDeCuenta[]>;
  /** La partida de cierre del ejercicio del corte está contabilizada y cae dentro del corte. */
  ejercicioCerrado(corte: string): Promise<boolean>;
  /** Las líneas del rango de esas cuentas, en orden de cuenta, fecha (apertura primero) y número; pide una más que el tope. */
  lineas(datos: { rango: RangoDeFechas; cuentaIds: readonly string[]; tope: number }): Promise<LineaDeLibro[]>;
  /** Debe − Haber acumulado de todo lo contabilizado hasta la fecha, por cuenta. */
  saldoAFecha(corte: string, cuentaIds: readonly string[]): Promise<Map<string, number>>;
  /** Lo que a la fecha de corte explica la diferencia entre auxiliares y Mayor (partidas conciliatorias, §3.3). */
  conciliatorias(corte: CorteDeConciliatorias): Promise<Conciliatoria[]>;
}

/** Lo que movió un tercero en una cuenta (mismo criterio de saldo inicial que `ConsultasDeSaldos.movimientos`). */
export interface SaldoDeTercero {
  terceroId: string;
  nombre: string;
  inicialCentavos: number;
  debeCentavos: number;
  haberCentavos: number;
}

/** Lo que mueven en una cuenta las líneas sin tercero. */
export type SumasSinTercero = Pick<SaldoDeTercero, 'inicialCentavos' | 'debeCentavos' | 'haberCentavos'> & {
  /** Debe más Haber anteriores al rango: se ve aunque se anulen y el saldo anterior quede en cero. */
  movidoAntesCentavos: number;
  /** Al final del rango queda algo sin tercero que no se saldó al asignarlo. */
  porAsignar: boolean;
};

export interface ConsultasDelAuxiliar {
  /** La cuenta está marcada con «Pide tercero». */
  pideTercero(cuentaId: string): Promise<boolean>;
  /** Las líneas con `tercero_id` vacío, no las de tercero reservado (P-14). */
  sinTercero(datos: { rango: RangoDeFechas; cuentaId: string }): Promise<SumasSinTercero>;
  /** Las líneas sin tercero del rango; pide una más que el tope. */
  lineasSinTercero(datos: { rango: RangoDeFechas; cuentaId: string; tope: number }): Promise<LineaDeLibro[]>;
  saldos(datos: { rango: RangoDeFechas; cuentaId: string; terceroId?: string }): Promise<SaldoDeTercero[]>;
  lineas(datos: {
    rango: RangoDeFechas;
    cuentaId: string;
    terceroIds: readonly string[];
    tope: number;
  }): Promise<LineaDeLibro[]>;
}

export interface FiltroDeHechosSinPartida {
  desde?: string;
  hasta?: string;
  /** Solo los hechos con este error; los eventos sin hecho no tienen ninguno y no salen. */
  codigo?: string;
  pagina: number;
  tamano: number;
}

/**
 * Mientras la apertura no está armada, los saldos iniciales de bodega la esperan: no son pendientes. `antesDe` es la
 * fecha de inicio; nula si la contabilidad todavía no se inició.
 */
export interface SaldosPorApartar {
  antesDe: string | null;
}

export type ListaDeHechosSinPartida = Pick<HechosSinPartidaDto, 'elementos' | 'total' | 'esperanLaApertura'>;

/** Los hechos con error o pendientes y los eventos contables que no llegaron a hecho. */
export interface ConsultasDeHechosSinPartida {
  listar(
    filtro: FiltroDeHechosSinPartida,
    nombresDeEventos: readonly string[],
    apartar: SaldosPorApartar | null,
  ): Promise<ListaDeHechosSinPartida>;
  /** Los saldos iniciales de bodega vigentes con fecha anterior a esa. */
  saldosDeBodegaAntesDe(fecha: string): Promise<number>;
}

export interface FiltroDePartidasPorOrigen {
  modulo?: string;
  documentoId?: string;
  desde?: string;
  hasta?: string;
  pagina: number;
  tamano: number;
}

/** Qué partida hizo cada documento de cada módulo. */
export interface ConsultasDePartidasPorOrigen {
  listar(filtro: FiltroDePartidasPorOrigen): Promise<PartidasPorOrigenDto>;
}
