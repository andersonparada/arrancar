import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CuentaBancaria } from '../../../dominio/cuenta-bancaria.js';
import { MonedaNoDisponible } from '../../../../core/monedas/dominio/errores.js';
import { MONEDA_BASE } from '../../../../core/monedas/dominio/moneda.js';
import type { MonedasDeBancos } from '../../puertos/puertos-de-moneda.js';
import type { ConsultasCuentasBancarias } from '../../puertos/consultas-cuentas-bancarias.js';
import type { RepositorioCuentasBancarias } from '../../puertos/repositorio-cuentas-bancarias.js';

/** Lo que usan los casos de uso de las cuentas bancarias. */
export interface DependenciasDeCuentasBancarias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioCuentasBancarias;
  consultas: ConsultasCuentasBancarias;
  auditoria: Auditoria;
  /** Las monedas extranjeras que se pueden estrenar en una cuenta (Multimoneda activo). */
  monedas: MonedasDeBancos;
}

/**
 * Una cuenta nueva (o que cambia de moneda) solo puede ser en quetzales o en una moneda que Multimoneda ofrece.
 * @throws MonedaNoDisponible si la moneda está inactiva o el módulo Multimoneda no está activo.
 */
export async function exigirMonedaDisponible(
  { monedas }: Pick<DependenciasDeCuentasBancarias, 'monedas'>,
  operador: Operador,
  moneda: string | undefined,
): Promise<void> {
  if (moneda === undefined || moneda === MONEDA_BASE) return;
  if (!(await monedas.disponibles(operador)).includes(moneda)) throw new MonedaNoDisponible(moneda);
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function cuentaBancariaExistente(
  repositorio: RepositorioCuentasBancarias,
  id: string,
): Promise<CuentaBancaria> {
  const cuentaBancaria = await repositorio.buscar(Identificador.desde(id));
  if (!cuentaBancaria) throw new RecursoNoEncontrado('La cuenta bancaria');
  return cuentaBancaria;
}
