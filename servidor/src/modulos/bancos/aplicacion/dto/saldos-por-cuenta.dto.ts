import type { TipoDeCuenta } from '../../dominio/datos-de-tarjeta.js';
import type { ParteDeApertura } from '../../dominio/partes-de-apertura.js';

/** Qué es una partida que el banco aún no ha visto a la fecha del reporte. */
export type CategoriaEnTransito =
  'cheque_en_circulacion' | 'deposito_en_transito' | 'debito_en_transito' | 'error_del_banco';

/** Un movimiento en tránsito a la fecha (detalle desplegable). */
export interface PartidaEnTransitoDto {
  movimientoId: string;
  cuentaBancariaId: string;
  categoria: CategoriaEnTransito;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  monto: string;
  numeroDeCheque: number | null;
  referencia: string | null;
  beneficiario: string | null;
  parteDeApertura: ParteDeApertura | null;
}

/** Cuántas partidas de una categoría hay y su monto (siempre positivo; en los errores del banco, el efecto neto en libros). */
export interface TotalEnTransitoDto {
  cantidad: number;
  monto: string;
}

/** Un mes conciliado (autorizado): año y mes de 1 a 12. */
export interface MesDeConciliacionDto {
  anio: number;
  mes: number;
}

export interface SaldoDeCuentaDto {
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  bancoNombre: string | null;
  numero: string;
  /** La moneda de la cuenta: todos sus montos van en ella (nunca se suman monedas distintas). */
  moneda: string;
  activo: boolean;
  tipo: TipoDeCuenta;
  /** Solo tarjetas de crédito. */
  limiteDeCredito: string | null;
  /**
   * Créditos menos débitos vigentes con fecha hasta el corte. En una tarjeta de crédito sale negativo cuando se debe:
   * la pantalla lo muestra como «Saldo por pagar».
   */
  saldoEnLibros: string;
  /** Cheques vigentes con fecha posterior al corte (comprometido). */
  chequesPosfechados: string;
  /** Saldo en libros menos posfechados; no suma el sobregiro autorizado ni los fondos retenidos. */
  disponible: string;
  /** Hay posfechados y el disponible quedó negativo. */
  fondosInsuficientes: boolean;
  chequesEnCirculacion: TotalEnTransitoDto;
  depositosEnTransito: TotalEnTransitoDto;
  debitosEnTransito: TotalEnTransitoDto;
  /** El monto es el efecto neto en libros (puede ser negativo). */
  erroresDelBanco: TotalEnTransitoDto;
  /** Lo que debería mostrar el estado de cuenta del banco al corte. */
  saldoSegunBanco: string;
  ultimaConciliacion: MesDeConciliacionDto | null;
  /** Tiene movimientos de meses completos anteriores al corte y su última conciliación autorizada no los cubre. */
  atrasada: boolean;
  partidas: PartidaEnTransitoDto[];
}

/** Un lado del balance, sin compensar con el otro (NIIF para las Pymes 2.52). Siempre valores positivos. */
export interface TotalDeSaldosDto {
  cantidadDeCuentas: number;
  saldoEnLibros: string;
  chequesPosfechados: string;
  disponible: string;
}

/** Los totales sin compensar de las cuentas de una misma moneda. */
export interface TotalesDeUnaMonedaDto {
  moneda: string;
  bancos: TotalDeSaldosDto;
  sobregiros: TotalDeSaldosDto;
  tarjetas: TotalDeSaldosDto;
  tarjetasConSaldoAFavor: TotalDeSaldosDto;
}

export interface ReporteDeSaldosPorCuentaDto {
  fecha: string;
  cuentas: SaldoDeCuentaDto[];
  /**
   * Los totales de abajo (`bancos`, `sobregiros`, `tarjetas` y `tarjetasConSaldoAFavor`) son los de las cuentas en
   * quetzales; los de cada moneda, quetzales incluidos, están en `porMoneda` (quetzales primero, luego por código).
   */
  porMoneda: TotalesDeUnaMonedaDto[];
  /** Cuentas con saldo en libros de cero o positivo. */
  bancos: TotalDeSaldosDto;
  /** Cuentas con saldo en libros negativo, en valor absoluto (una tarjeta de crédito no es un sobregiro). */
  sobregiros: TotalDeSaldosDto;
  /**
   * Tarjetas de crédito que se deben (o en cero), sin compensar con los bancos: `saldoEnLibros` es el saldo por pagar en
   * valor absoluto y `disponible`, lo que queda del límite de crédito.
   */
  tarjetas: TotalDeSaldosDto;
  /** Tarjetas con saldo a favor (pagaron de más o recibieron una devolución). */
  tarjetasConSaldoAFavor: TotalDeSaldosDto;
  nota: string;
}

export interface FiltroDeSaldosPorCuenta {
  fecha?: string;
  cuentaBancariaId?: string;
}
