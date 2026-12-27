/** Lo que faltó retener de una orden vista como pensión de alimentos, con lo retenido hoy (§43.19). */
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  faltanteComoAlimentos,
  type AlimentosSupuestos,
  type Faltante,
} from '../../../dominio/embargos/faltante-de-alimentos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { retencionesDeLaOrden } from './medir-lo-de-mas.js';

export async function faltanteDeAlimentos(
  dependencias: DependenciasDeEmbargos,
  descuentoId: string,
  supuestos: AlimentosSupuestos,
): Promise<Faltante> {
  const { persona } = await retencionesDeLaOrden(dependencias, descuentoId);
  if (!persona) return { lineas: [], total: deCentavos(0) };
  return faltanteComoAlimentos(persona, descuentoId, supuestos);
}
