import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DestinosSinCalcular, exigirDiasParaAprobar } from '../../../dominio/dias-de-cuadrilla/dias-al-aprobar.js';
import { laboresConOtroDestino } from '../../../dominio/reparto/destinos-al-aprobar.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

type Dependencias = Pick<DependenciasDeCalculo, 'diasDeCuadrilla' | 'costoEnCultivos'>;

/**
 * No se aprueba con días pendientes, ni con un reparto que ya no es el que daría la labor (se enlazó, cambió de destino
 * o se apagó el módulo entre calcular y aprobar): el costo quedaría en el gasto con la planilla cerrada.
 * @throws DiasPorCompletar, RevisionesSinAtender, DiasSinCalcular o DestinosSinCalcular.
 */
export async function exigirDiasAlDia(
  { diasDeCuadrilla, costoEnCultivos }: Dependencias,
  operador: Operador,
  planillaId: string,
): Promise<void> {
  exigirDiasParaAprobar(await diasDeCuadrilla.pendientes(planillaId));
  const repartidos = await diasDeCuadrilla.destinosDelReparto(planillaId);
  const viejas = laboresConOtroDestino(repartidos, await costoEnCultivos.activo(operador));
  if (viejas.length > 0) throw new DestinosSinCalcular(viejas);
}
