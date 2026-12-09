import { NotaDeBancosNoSirve } from './errores-de-movimientos.js';

/** Lo que Ventas y cobros necesita saber de un movimiento de Bancos para ligarlo a un depósito de caja. */
export interface NotaDeBancosParaLigar {
  tipo: 'credito' | 'debito' | 'cheque';
  montoEnCentavos: number;
  saldoInicial: boolean;
  /** Anulada a la antigua o revertida con su inverso. */
  sinEfecto: boolean;
  /** Es el inverso de otro movimiento. */
  esInverso: boolean;
  /** Ya la reclamó un documento de otro módulo. */
  tieneOrigen: boolean;
  /** Otro depósito de caja, un cobro o un depósito de efectivo ya la usa. */
  yaLigada: boolean;
  /** Es de una cuenta en quetzales: Ventas y cobros contabiliza en quetzales y no conoce la moneda extranjera. */
  enQuetzales: boolean;
}

type Regla = readonly [falla: (nota: NotaDeBancosParaLigar) => boolean, motivo: string];

const reglasDeLaNota = (montoEnCentavos: number): readonly Regla[] => [
  [(nota) => nota.tipo !== 'credito' || nota.esInverso, 'debe ser una nota de crédito.'],
  [(nota) => nota.saldoInicial, 'es parte del saldo inicial.'],
  [(nota) => nota.sinEfecto, 'está anulada o revertida.'],
  [(nota) => nota.tieneOrigen, 'ya pertenece a otro documento.'],
  [(nota) => !nota.enQuetzales, 'es de una cuenta en otra moneda.'],
  [(nota) => nota.yaLigada, 'ya respalda otro cobro o depósito.'],
  [(nota) => nota.montoEnCentavos !== montoEnCentavos, 'su monto no es el del depósito.'],
];

/**
 * Una nota existente confirma un depósito de caja solo si es un crédito vigente, del mismo monto, sin origen en otro
 * documento y que nadie más use (VCJ-10).
 * @throws NotaDeBancosNoSirve
 */
export function exigirNotaLigable(nota: NotaDeBancosParaLigar | null, montoEnCentavos: number): void {
  if (!nota) throw new NotaDeBancosNoSirve('no existe en esta empresa.');
  const incumplida = reglasDeLaNota(montoEnCentavos).find(([falla]) => falla(nota));
  if (incumplida) throw new NotaDeBancosNoSirve(incumplida[1]);
}
