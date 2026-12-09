import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { NotaDeBancosParaLigar } from '../../dominio/nota-de-bancos-para-caja.js';

/** La nota de crédito que Bancos registra cuando se confirma el depósito de un turno (VCJ-10). */
export interface NotaDeDepositoDeCajaPorRegistrar {
  /** El movimiento de caja: Bancos lo guarda como el origen de la nota, sin llave. */
  movimientoDeCajaId: string;
  cuentaBancariaId: string;
  fecha: string;
  montoCentavos: number;
  referencia: string | null;
}

/** La orden a Bancos (por el mediador) del depósito de un turno. */
export interface OrdenDeDepositoDeCajaAlBanco {
  /** @throws BancosNoDisponible */
  registrar(operador: Operador, nota: NotaDeDepositoDeCajaPorRegistrar): Promise<{ movimientoId: string }>;
  /**
   * Hace del depósito el origen de una nota que ya existía, para que Bancos no la anule, corrija ni elimine sin él.
   * @throws BancosNoDisponible
   */
  ligar(operador: Operador, ligadura: { movimientoDeCajaId: string; movimientoDeBancoId: string }): Promise<void>;
}

/** Una nota de crédito de Bancos que podría confirmar un depósito: mismo monto, sin otro documento ni otro uso. */
export interface NotaDeBancosCandidata {
  id: string;
  fecha: string;
  cuentaBancaria: string;
  referencia: string | null;
  beneficiario: string | null;
  /** Con dos decimales. */
  monto: string;
}

/** Lee, con la transacción en curso, el movimiento de Bancos que se quiere ligar a un depósito de caja. */
export interface LecturaDeNotasParaLigar {
  /** `null` si no existe en la empresa. */
  buscar(movimientoDeBancosId: string): Promise<NotaDeBancosParaLigar | null>;
  /** Las notas de crédito vigentes de ese monto que se pueden ligar, de la más nueva a la más vieja (hasta 50). */
  candidatas(montoEnCentavos: number): Promise<NotaDeBancosCandidata[]>;
  /** Los números de los depósitos de caja que usan ese movimiento de Bancos (cualquiera sea su estado). */
  depositosQueLoUsan(movimientoDeBancosId: string): Promise<number[]>;
}
