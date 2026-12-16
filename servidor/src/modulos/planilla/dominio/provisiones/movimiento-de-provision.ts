/** Las cuatro provisiones laborales que Planilla controla por relación y tipo (`docs/modulos/diseno-planilla.md` §9.3). */
export const TIPOS_DE_PROVISION = ['aguinaldo', 'bono_14', 'vacaciones', 'indemnizacion'] as const;
export type TipoDeProvision = (typeof TIPOS_DE_PROVISION)[number];

/** El devengo suma al saldo; lo cargado por un pago (C2) y lo liberado por un finiquito (P-33) lo restan. */
export type ClaseDeMovimiento = 'devengo' | 'cargo' | 'liberacion';

/** Un movimiento de la provisión de una relación, en centavos y siempre positivo. */
export interface MovimientoDeProvision {
  relacionId: string;
  tipo: TipoDeProvision;
  clase: ClaseDeMovimiento;
  montoCentavos: number;
}

/** El efecto del movimiento sobre el saldo acreedor de la provisión: el devengo suma y lo demás resta. */
export const efectoEnElSaldo = ({ clase, montoCentavos }: MovimientoDeProvision, reversa = false): number => {
  const efecto = clase === 'devengo' ? montoCentavos : -montoCentavos;
  return reversa ? -efecto : efecto;
};
