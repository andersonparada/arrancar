import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { RUBROS_DE_PASIVO, RUBROS_DE_PATRIMONIO, type Rubro, type TipoDeCuenta } from './rubros.js';

/** Lo que se mira de la cuenta enlazada. */
export interface CuentaDelAviso {
  rubro: Rubro | null;
  tipo: TipoDeCuenta;
  naturaleza: 'deudora' | 'acreedora';
}

const AVISOS = {
  efectivo: 'Es una cuenta de efectivo: enlazar un gasto ahí casi siempre es un error.',
  pasivo: 'Es una cuenta de pasivo: sirve solo para facturas que pagan algo ya anotado como deuda (una provisión).',
  capital: 'Es una cuenta de capital: sirve solo para gastos personales del dueño que se llevan a sus retiros.',
  sinRubro: 'Es una cuenta de pasivo o de capital: revise que sea la correcta.',
};

const esDe = (rubros: readonly Rubro[], rubro: Rubro | null): boolean => !!rubro && rubros.includes(rubro);

/**
 * Lo que conviene revisar de un enlace que se admite pero rara vez es correcto: un gasto contra efectivo, pasivo o
 * capital. Avisa, no bloquea (QA-16).
 */
export function avisoDeEnlace(rol: RolDeCuenta, { rubro, tipo, naturaleza }: CuentaDelAviso): string | null {
  if (rol !== 'gasto_por_concepto') return null;
  if (rubro === 'efectivo') return AVISOS.efectivo;
  if (esDe(RUBROS_DE_PASIVO, rubro)) return AVISOS.pasivo;
  if (esDe(RUBROS_DE_PATRIMONIO, rubro)) return AVISOS.capital;
  return !rubro && tipo === 'balance' && naturaleza === 'acreedora' ? AVISOS.sinRubro : null;
}
