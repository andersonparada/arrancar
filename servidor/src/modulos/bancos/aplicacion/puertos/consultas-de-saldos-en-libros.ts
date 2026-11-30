/** El saldo en libros de una cuenta bancaria a una fecha, en centavos (positivo = a favor de la empresa). */
export interface SaldoEnLibrosDeCuenta {
  cuentaBancariaId: string;
  nombre: string;
  saldoCentavos: number;
}

/** Los saldos en libros por cuenta que Bancos le da a Contabilidad. Corre dentro de la transacción de quien pregunta. */
export interface ConsultasDeSaldosEnLibros {
  /** Todas las cuentas con su saldo de lo vigente hasta `fecha` inclusive (anulados fuera); las de saldo cero también. */
  hasta(fecha: string): Promise<SaldoEnLibrosDeCuenta[]>;
}
