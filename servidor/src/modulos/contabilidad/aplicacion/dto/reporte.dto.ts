import type { TipoDeConciliatoria } from '../../dominio/cierre/conciliatorias.js';
import type { TipoDePartida } from '../../dominio/tipos-de-partida.js';

/*
 * Los reportes (`docs/modulos/diseno-contabilidad.md` §12). El dinero viaja como texto con dos decimales. Un saldo con
 * signo es positivo si es deudor y negativo si es acreedor.
 */

export interface LineaDelDiarioDto {
  numero: number;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  debe: string;
  haber: string;
  descripcion: string | null;
  /** El nombre del tercero de la línea; si la lectura está reservada (P-14), su referencia. */
  tercero?: string | null;
}

/** Una partida del Diario; la anulada se muestra marcada y no suma en los totales. */
export interface PartidaDelDiarioDto {
  id: string;
  numero: number;
  /** El correlativo del Diario en orden de fecha (P-3 b); `null` mientras su mes no está cerrado. */
  numeroDeDiario: number | null;
  fecha: string;
  /** El período de la partida (1 a 13): el 13 lleva fecha 31 de diciembre y no se mezcla con diciembre. */
  mes: number;
  tipo: TipoDePartida;
  anulada: boolean;
  glosa: string;
  total: string;
  lineas: LineaDelDiarioDto[];
}

export interface DiarioDto {
  partidas: PartidaDelDiarioDto[];
  /** Cuántas partidas tiene el rango (contabilizadas y anuladas). */
  total: number;
  /** Lo que suman las contabilizadas del rango, no solo las de la página. */
  debe: string;
  haber: string;
}

export interface MovimientoDeLibroDto {
  partidaId: string;
  numero: number;
  numeroDeDiario: number | null;
  fecha: string;
  tipo: TipoDePartida;
  glosa: string;
  descripcion: string | null;
  debe: string;
  haber: string;
  /** Saldo con signo después de este movimiento. */
  saldo: string;
  /** Solo en el Mayor: el nombre del tercero o, si está reservado (P-14), su referencia. */
  tercero?: string | null;
}

export interface MayorDeCuentaDto {
  cuentaId: string;
  codigo: string;
  nombre: string;
  saldoAnterior: string;
  movimientos: MovimientoDeLibroDto[];
  debe: string;
  haber: string;
  saldoFinal: string;
}

export interface MayorDto {
  cuentas: MayorDeCuentaDto[];
  /** Cuántas cuentas con saldo o movimiento tiene el filtro. */
  total: number;
}

/** Un saldo repartido en sus dos columnas. */
export interface SaldoEnColumnasDto {
  deudor: string;
  acreedor: string;
}

export interface FilaDelBalanceDto {
  cuentaId: string;
  codigo: string;
  nombre: string;
  nivel: number;
  esDeDetalle: boolean;
  saldoInicial: SaldoEnColumnasDto;
  debe: string;
  haber: string;
  saldoFinal: SaldoEnColumnasDto;
}

export interface BalanceDeComprobacionDto {
  desde: string;
  hasta: string;
  /** El año del corte ya tiene partida de cierre: se puede ver antes o después de ella. */
  ejercicioCerrado: boolean;
  /** Las cifras no llevan la partida de cierre del año del corte. */
  antesDelCierre: boolean;
  filas: FilaDelBalanceDto[];
  totales: { saldoInicial: SaldoEnColumnasDto; debe: string; haber: string; saldoFinal: SaldoEnColumnasDto };
  cuadra: boolean;
}

export interface MovimientoDelAuxiliarDto extends MovimientoDeLibroDto {
  terceroId: string;
}

export interface AuxiliarDeTerceroDto {
  terceroId: string;
  nombre: string;
  saldoAnterior: string;
  movimientos: MovimientoDelAuxiliarDto[];
  debe: string;
  haber: string;
  saldoFinal: string;
}

/** Lo que mueve la cuenta sin decir de quién es (CT-TER-A). */
export interface AuxiliarSinTerceroDto {
  saldoAnterior: string;
  debe: string;
  haber: string;
  saldoFinal: string;
  movimientos: MovimientoDeLibroDto[];
  /** El detalle pasó del tope: solo van los totales, el resto se ve en el Mayor. */
  movimientosOmitidos: boolean;
  /** Queda algo por asignar al final del rango; si no, lo que se ve ya se saldó y no hay nada que avisar. */
  porAsignar: boolean;
}

export interface AuxiliarPorTerceroDto {
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  terceros: AuxiliarDeTerceroDto[];
  /** Suma de los saldos finales de los terceros mostrados. */
  saldoFinal: string;
  /** La cuenta pide tercero: lo que no lo trae es un aviso y no solo información. */
  pideTercero: boolean;
  /** Las líneas sin tercero; `null` si no hay ninguna que cuente. */
  sinTercero: AuxiliarSinTerceroDto | null;
  /** El saldo de la cuenta al final del rango según el Mayor, para comprobar contra el detalle. */
  saldoDelMayor: string;
}

/** De dónde sale lo que no se pudo contabilizar: un hecho con error o pendiente, o un evento que nunca llegó a hecho. */
export type OrigenDeLoQueFalta = 'hecho' | 'evento';

export interface HechoSinPartidaDto {
  origen: OrigenDeLoQueFalta;
  eventoId: string;
  nombre: string;
  fecha: string;
  /** `sin_partida` solo sale con su motivo (`errorDetalle`): no queda nada por hacer. */
  estado: 'con_error' | 'pendiente' | 'sin_procesar' | 'sin_partida';
  errorCodigo: string | null;
  errorDetalle: string | null;
}

export interface HechosSinPartidaDto {
  elementos: HechoSinPartidaDto[];
  total: number;
  /** Saldos iniciales de bodega que entran al armar la apertura; no cuentan en `total`. */
  esperanLaApertura: number;
  /** Si la carga inicial ya se cerró: entonces lo que espera ya debería estar en los libros. */
  cargaCerrada: boolean;
  /** Saldos de bodega que se quedaron fuera de la apertura armada sin Inventarios. */
  saldosFueraDeLaApertura: number;
  /** Lo que se le dice al usuario de ellos; nulo si no hay ninguno. */
  avisoDeSaldosFuera: string | null;
}

export interface PartidaDeUnOrigenDto {
  modulo: string;
  documentoId: string;
  partidaId: string;
  numero: number | null;
  fecha: string;
  tipo: TipoDePartida;
  estado: string;
  glosa: string;
  total: string;
  /** Es la reversa de otra partida. */
  esReversa: boolean;
}

export interface PartidasPorOrigenDto {
  elementos: PartidaDeUnOrigenDto[];
  total: number;
}

export interface DiferenciaDeCuadraturaDto {
  cuentaId: string;
  cuenta: string;
  modulos: string[];
  roles: string[];
  auxiliares: string;
  mayor: string;
  diferencia: string;
  /** Lo que el Mayor asienta en otra fecha, Debe − Haber. */
  conciliatorias: string;
  /** Mayor + conciliatorias − auxiliares: la diferencia de verdad. */
  sinExplicar: string;
  documentos: DocumentoConciliatorioDto[];
}

/** Una partida que explica parte de la diferencia de una cuenta (sin nombres de terceros). */
export interface DocumentoConciliatorioDto {
  partidaId: string;
  numero: number | null;
  descripcion: string;
  tipo: TipoDeConciliatoria;
  fechaDelHecho: string;
  fecha: string;
  fechaDeAnulacion: string | null;
  /** Debe − Haber en la cuenta. */
  monto: string;
}

export interface SaldoSinEnlaceDto {
  modulo: string;
  rol: string;
  llave: string | null;
  monto: string;
}

export interface CuadraturasDto {
  /** Cada cuenta que se comparó, con lo de los auxiliares, el Mayor y la diferencia (cero si cuadra). */
  comparadas: DiferenciaDeCuadraturaDto[];
  corte: string;
  diferencias: DiferenciaDeCuadraturaDto[];
  sinEnlace: SaldoSinEnlaceDto[];
  /** Lo que cada módulo dijo que no pudo calcular o dejó sin resolver. */
  pendientes: Array<{ modulo: string; mensaje: string }>;
  cuadra: boolean;
  /** Cuántos documentos se asientan en otra fecha y por cuánto. */
  conciliado: { documentos: number; monto: string };
}
