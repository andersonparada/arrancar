import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  chocan,
  excluidosDe,
  paresDelCandidato,
  porPreguntar,
  porPreguntarParaOfrecer,
  type Respaldo,
} from '../../../dominio/mismo-respaldo.js';
import type { ModuloDeDocumentoDeVenta } from '../../../dominio/tipos-de-salida.js';
import type { RespaldoUsado } from '../../puertos/repositorio-de-salidas.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

/** Lo ligado a las otras ventas de ganado: lo de la venta que se está ligando no cuenta. */
async function ligadosAOtras({ repositorio }: DependenciasDeVentas, ventaId: string): Promise<RespaldoUsado[]> {
  return (await repositorio.respaldosUsados()).filter((usado) => usado.ventaId !== ventaId);
}

function paresDe(
  { documentosDeVenta }: DependenciasDeVentas,
  operador: Operador,
  pedido: { ventaIds: string[]; facturaIds: string[] },
) {
  if (pedido.ventaIds.length + pedido.facturaIds.length === 0) return Promise.resolve([]);
  return documentosDeVenta.facturasDe(operador, pedido);
}

/**
 * La otra venta de ganado que ya respalda el candidato, si la hay. Se mira al ligar y no al guardar la liga, porque la
 * factura de una venta se puede registrar después.
 */
export async function ventaQueChoca(
  dependencias: DependenciasDeVentas,
  operador: Operador,
  { ventaId, candidato }: { ventaId: string; candidato: Respaldo },
): Promise<RespaldoUsado | null> {
  const otros = await ligadosAOtras(dependencias, ventaId);
  if (otros.length === 0) return null;
  const todos = await paresDe(dependencias, operador, porPreguntar([candidato]));
  const pares = paresDelCandidato(candidato, todos);
  return otros.find((otro) => chocan(candidato, otro, pares)) ?? null;
}

/** Los documentos de la lista de un módulo que ya respaldan otras ventas de ganado. */
export async function excluidosParaLigar(
  dependencias: DependenciasDeVentas,
  operador: Operador,
  { ventaId, modulo }: { ventaId: string; modulo: ModuloDeDocumentoDeVenta },
): Promise<string[]> {
  const ligados = await ligadosAOtras(dependencias, ventaId);
  const pares = await paresDe(dependencias, operador, porPreguntarParaOfrecer(modulo, ligados));
  return excluidosDe(modulo, ligados, pares);
}
