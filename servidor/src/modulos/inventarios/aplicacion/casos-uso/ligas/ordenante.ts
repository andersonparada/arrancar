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
  for (const modulo of await dependencias.ligas.origenesDe(entradaIds))
    await exigirModuloApagado(dependencias, operador, modulo);
}

/** Las entradas que una persona puede ligar desde Inventarios. */
export async function sinLoOrdenado<Entrada extends { id: string }>(
  dependencias: DependenciasDeLigas,
  operador: Operador,
  entradas: readonly Entrada[],
): Promise<Entrada[]> {
  const activos = await dependencias.modulosActivos.activosPara(operador.cuentaId);
  const libres: Entrada[] = [];
  for (const entrada of entradas) {
    const origenes = await dependencias.ligas.origenesDe([entrada.id]);
    if (!origenes.some((modulo) => activos.has(modulo))) libres.push(entrada);
  }
  return libres;
}
