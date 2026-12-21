import { NATURALEZAS, type Naturaleza } from '../naturalezas.js';
import type { TipoDeProvision } from './movimiento-de-provision.js';

const TIPO_DE_NATURALEZA_DE_PROVISION: Readonly<Record<string, TipoDeProvision>> = {
  provision_aguinaldo: 'aguinaldo',
  provision_bono_14: 'bono_14',
  provision_vacaciones: 'vacaciones',
  provision_indemnizacion: 'indemnizacion',
};

/** El tipo de provisión que devenga una línea de provisión (no las cuotas omitidas); `null` si no es de las cuatro. */
export const tipoQueDevenga = (naturaleza: Naturaleza): TipoDeProvision | null =>
  TIPO_DE_NATURALEZA_DE_PROVISION[naturaleza] ?? null;

/** El tipo de provisión que un ingreso paga (C2): aguinaldo, Bono 14, vacaciones gozadas o compensadas e indemnización. */
export function tipoQueCancela(naturaleza: Naturaleza): TipoDeProvision | null {
  const definicion: { cancelaProvision?: string } = NATURALEZAS[naturaleza];
  return definicion.cancelaProvision === undefined ? null : tipoQueDevenga(definicion.cancelaProvision as Naturaleza);
}

/** La clave de sistema del concepto que provisiona un tipo. */
export const claveDeConceptoDeProvision = (tipo: TipoDeProvision): string => `provision_${tipo}`;
