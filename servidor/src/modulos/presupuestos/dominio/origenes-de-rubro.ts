import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { MedidaDeRubro } from './rubro.js';

/** De dónde sale el gasto real de un rubro: una cuenta contable o un concepto de gasto del libro de compras. */
export type ClaseDeOrigen = 'cuenta' | 'concepto';

/** Un origen elegido no sirve para el rubro. */
export class OrigenDeRubroInvalido extends DatoInvalido {
  readonly codigo = 'origen_de_rubro_invalido';
}

/** Los ingresos solo se leen de la contabilidad; las compras y las inversiones, del libro de compras (§9). */
const ADMITIDOS: Readonly<Record<MedidaDeRubro, readonly ClaseDeOrigen[]>> = {
  ingreso: ['cuenta'],
  gasto: ['cuenta', 'concepto'],
  compra: ['concepto'],
  inversion: ['concepto'],
  solo_dinero: [],
};

const NOMBRE_DE_CLASE: Readonly<Record<ClaseDeOrigen, string>> = {
  cuenta: 'cuentas contables',
  concepto: 'conceptos de gasto',
};

/** Las clases de origen que se le pueden ligar a un rubro que mide eso. */
export const clasesAdmitidas = (mide: MedidaDeRubro): readonly ClaseDeOrigen[] => ADMITIDOS[mide];

/** @throws OrigenDeRubroInvalido si un rubro con esa medida no admite esa clase de origen. */
export function exigirClaseAdmitida(mide: MedidaDeRubro, clase: ClaseDeOrigen): void {
  if (!ADMITIDOS[mide].includes(clase))
    throw new OrigenDeRubroInvalido(`Un rubro de ese tipo no admite ${NOMBRE_DE_CLASE[clase]}.`);
}

/** Lo que se revisa de una cuenta antes de ligarla a un rubro. */
export interface CuentaParaRubro {
  codigo: string;
  tipo: string;
  esDeDetalle: boolean;
  activo: boolean;
}

/**
 * Solo cuentas de resultados: un rubro con la cuenta «en proceso» de una siembra bajaría con cada cosecha. Y solo de
 * detalle, para que una cuenta y la que la contiene no caigan en dos rubros.
 * @throws OrigenDeRubroInvalido si la cuenta no sirve.
 */
export function exigirCuentaDeRubro({ codigo, tipo, esDeDetalle, activo }: CuentaParaRubro): void {
  if (tipo !== 'resultados')
    throw new OrigenDeRubroInvalido(`La cuenta ${codigo} es de balance: elija cuentas de resultados.`);
  if (!esDeDetalle) throw new OrigenDeRubroInvalido(`La cuenta ${codigo} agrupa otras: elija cuentas de detalle.`);
  if (!activo) throw new OrigenDeRubroInvalido(`La cuenta ${codigo} está inactiva.`);
}
