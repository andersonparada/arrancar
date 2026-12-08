import type { DatosDeTarjeta, TipoDeCuenta } from '../../dominio/datos-de-tarjeta.js';

/** Cuenta bancaria tal como lo ve el usuario en pantalla. */
export interface CuentaBancariaDto extends DatosDeTarjeta {
  id: string;
  nombre: string;
  bancoId: string;
  numero: string;
  tipo: TipoDeCuenta;
  observaciones: string | null;
  activo: boolean;
  /** La moneda de la cuenta (`GTQ` por omisión); el saldo y los montos de sus movimientos van en ella. */
  moneda: string;
  bancoNombre: string | null;
  /**
   * Créditos menos débitos vigentes, con dos decimales. En una tarjeta de crédito sale negativo cuando se debe: la
   * pantalla lo muestra como «Saldo por pagar».
   */
  saldo: string;
}

/**
 * Lo que se recibe para registrar o cambiar una cuenta bancaria, ya validado en su forma. Los datos de tarjeta son
 * opcionales: en las demás cuentas no se mandan.
 */
export type SolicitudDeCuentaBancaria = Omit<
  CuentaBancariaDto,
  'id' | 'bancoNombre' | 'saldo' | 'moneda' | keyof DatosDeTarjeta
> &
  Partial<DatosDeTarjeta> & {
    /** Sin moneda, quetzales; en una cuenta que se corrige, sin moneda se conserva la que tiene. */
    moneda?: string;
  };
