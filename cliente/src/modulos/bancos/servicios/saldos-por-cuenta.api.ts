import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { TipoDeCuenta } from './cuentas-bancarias.api';
import type { MesDeConciliacion } from './movimientos.api';

export type CategoriaEnTransito =
  'cheque_en_circulacion' | 'deposito_en_transito' | 'debito_en_transito' | 'error_del_banco';

/** Un movimiento que el banco aún no ha visto a la fecha del reporte. */
export interface PartidaEnTransito {
  movimientoId: string;
  cuentaBancariaId: string;
  categoria: CategoriaEnTransito;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  /** En la moneda de la cuenta. */
  monto: string;
  numeroDeCheque: number | null;
  referencia: string | null;
  beneficiario: string | null;
  parteDeApertura: string | null;
}

export interface TotalEnTransito {
  cantidad: number;
  monto: string;
}

export interface SaldoDeCuenta {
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
  /** En una tarjeta sale negativo cuando se debe: la pantalla lo muestra como «Saldo por pagar». */
  saldoEnLibros: string;
  chequesPosfechados: string;
  disponible: string;
  fondosInsuficientes: boolean;
  chequesEnCirculacion: TotalEnTransito;
  depositosEnTransito: TotalEnTransito;
  debitosEnTransito: TotalEnTransito;
  /** Efecto neto en libros; puede ser negativo. */
  erroresDelBanco: TotalEnTransito;
  saldoSegunBanco: string;
  ultimaConciliacion: MesDeConciliacion | null;
  atrasada: boolean;
  partidas: PartidaEnTransito[];
}

/** Un lado del balance, sin compensar con el otro. */
export interface TotalDeSaldos {
  cantidadDeCuentas: number;
  saldoEnLibros: string;
  chequesPosfechados: string;
  disponible: string;
}

/** Los totales sin compensar de las cuentas de una misma moneda. */
export interface TotalesDeUnaMoneda {
  moneda: string;
  bancos: TotalDeSaldos;
  sobregiros: TotalDeSaldos;
  tarjetas: TotalDeSaldos;
  tarjetasConSaldoAFavor: TotalDeSaldos;
}

export interface ReporteDeSaldosPorCuenta {
  fecha: string;
  cuentas: SaldoDeCuenta[];
  /** Los totales de cada moneda, quetzales primero; los de abajo son solo los de las cuentas en quetzales. */
  porMoneda: TotalesDeUnaMoneda[];
  bancos: TotalDeSaldos;
  sobregiros: TotalDeSaldos;
  /** Tarjetas de crédito que se deben, sin compensar: `saldoEnLibros` es lo que se debe y `disponible`, lo que queda del límite. */
  tarjetas: TotalDeSaldos;
  /** Tarjetas con saldo a favor. */
  tarjetasConSaldoAFavor: TotalDeSaldos;
  nota: string;
}

/** Fecha de corte y, si se quiere, una sola cuenta. */
export interface FiltroDeSaldos {
  fecha: string;
  cuentaBancariaId?: string;
  [clave: string]: string | undefined;
}

const RUTA = '/bancos/saldos-por-cuenta';

/** Saldos por cuenta: solo lectura, con su Excel. */
export class ApiSaldosPorCuenta {
  constructor(private readonly http: ClienteHttp) {}

  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  reporte(filtro: FiltroDeSaldos) {
    return this.http.obtener<ReporteDeSaldosPorCuenta>(RUTA, filtro);
  }
}

export const apiSaldosPorCuenta = new ApiSaldosPorCuenta(clienteHttp);
