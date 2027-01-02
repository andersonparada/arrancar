import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { documentoYaLigado, sePuedenJuntar } from '../../../dominio/errores-de-salidas.js';
import {
  chocan,
  excluidosDe,
  paresDelCandidato,
  porPreguntar,
  porPreguntarParaOfrecer,
  type Respaldo,
} from '../../../dominio/mismo-respaldo.js';
import type { Venta } from '../../../dominio/venta.js';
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
async function ventaQueChoca(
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

async function formaDe({ repositorioDeBajas }: DependenciasDeVentas, venta: Venta) {
  const bajas = await repositorioDeBajas.vigentesDeLaVenta(venta.id.valor);
  const porLotes = bajas.some((baja) => baja.instantanea().loteId !== null);
  return { localidadId: venta.instantanea().localidadId, porLotes };
}

/**
 * Un documento no respalda dos ventas de ganado (`mismo-respaldo.ts`). De la otra solo se dice el número si el operador
 * la ve; si no la ve es de otra finca y no se pueden juntar. Con el candado exclusivo tomado, nadie más está ligando.
 * @throws DocumentoDeVentaYaLigado
 */
export async function exigirRespaldoLibre(
  dependencias: DependenciasDeVentas,
  operador: Operador,
  { venta, candidato }: { venta: Venta; candidato: Respaldo },
): Promise<void> {
  const otro = await ventaQueChoca(dependencias, operador, { ventaId: venta.id.valor, candidato });
  if (!otro) return;
  const visible = await dependencias.repositorio.buscar(Identificador.desde(otro.ventaId));
  const cual = visible ? numeroConAnio(visible.instantanea().numero, visible.instantanea().anioDeNumero, '/') : null;
  const juntables =
    visible !== null && sePuedenJuntar(await formaDe(dependencias, venta), await formaDe(dependencias, visible));
  const activos = await dependencias.modulos.activosPara(operador.cuentaId);
  throw documentoYaLigado(cual, { juntables, conVentasYCobros: activos.has('cuentas-por-cobrar') });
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
