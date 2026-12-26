import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LaborDeCultivosYaEnlazada } from '../../../dominio/errores-de-labor.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';

/**
 * Enlaza la labor con la de Cultivos que se escogió, en la misma transacción. Volver a guardar el mismo enlace no hace
 * nada.
 * @returns Verdadero si el enlace es nuevo.
 * @throws LaborDeCultivosYaEnlazada si otra labor la tomó.
 */
export async function enlazarConCultivos(
  { cultivos }: Pick<DependenciasDeLabores, 'cultivos'>,
  operador: Operador,
  { laborId, tipoDeLaborId }: { laborId: string; tipoDeLaborId?: string | null },
): Promise<boolean> {
  if (!tipoDeLaborId) return false;
  const { enlazados } = await cultivos.enlaces(operador);
  if (enlazados.some((e) => e.tipoDeLaborId === tipoDeLaborId && e.laborId === laborId)) return false;
  const hecho = await cultivos.enlazar(operador, [{ tipoDeLaborId, laborId }]);
  if (hecho.enlazados !== 1) throw new LaborDeCultivosYaEnlazada();
  return true;
}
