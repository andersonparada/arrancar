import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenadaPorOtroModulo } from '../../../dominio/errores-de-ligas.js';
import type { DependenciasDeLigas } from './dependencias.js';

/**
 * Lo que otro módulo recibió (una orden de compra) lo liga y desliga él; con ese módulo apagado vuelve a ser de
 * Inventarios, para que no quede por facturar para siempre.
 * @throws OrdenadaPorOtroModulo.
 */
export async function exigirModuloApagado(
  { modulosActivos }: DependenciasDeLigas,
  { cuentaId }: Operador,
  modulo: string,
): Promise<void> {
  if ((await modulosActivos.activosPara(cuentaId)).has(modulo)) throw new OrdenadaPorOtroModulo();
}

/** @throws OrdenadaPorOtroModulo si alguna de las entradas la ordenó un módulo encendido. */
export async function exigirSinOrdenante(
  dependencias: DependenciasDeLigas,
  operador: Operador,
  entradaIds: readonly string[],
): Promise<void> {
  const ordenantes = await dependencias.ligas.ordenantesDe(entradaIds);
  for (const modulo of new Set(ordenantes.values())) await exigirModuloApagado(dependencias, operador, modulo);
}

/** Las entradas que una persona puede ligar desde Inventarios. */
export async function sinLoOrdenado<Entrada extends { id: string }>(
  dependencias: DependenciasDeLigas,
  operador: Operador,
  entradas: readonly Entrada[],
): Promise<Entrada[]> {
  const activos = await dependencias.modulosActivos.activosPara(operador.cuentaId);
  const ordenantes = await dependencias.ligas.ordenantesDe(entradas.map((entrada) => entrada.id));
  return entradas.filter((entrada) => !activos.has(ordenantes.get(entrada.id) ?? ''));
}
