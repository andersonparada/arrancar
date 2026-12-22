import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/**
 * Las condonaciones y reintegros que ninguna planilla aprobada tomó siguen a la persona (§37.18, decisión 1): se llama al
 * terminar, al anular la terminación y cada vez que cambia su condición (también al recontratar), en la misma transacción.
 */
export async function ubicarNovedadesDeDescuentos(
  dependencias: Pick<DependenciasDeTrabajadores, 'relaciones' | 'politica'>,
  operador: Operador,
  trabajadorId: string,
): Promise<void> {
  const liquidaAqui = await dependencias.politica.finiquitoHabilitado(operador);
  await dependencias.relaciones.ubicarNovedadesDe(trabajadorId, !liquidaAqui);
}
