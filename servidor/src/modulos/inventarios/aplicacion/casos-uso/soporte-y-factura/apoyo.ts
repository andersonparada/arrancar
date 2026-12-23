import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ajusteSegunLaVista, type AjusteDto } from '../../dto/ajuste.dto.js';
import { FacturaNoAplica, SoporteNoCorregible } from '../../errores-de-soporte-y-factura.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { HuellaDeArchivo, LineaConFactura } from '../../puertos/soporte-y-factura.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { buscarBloqueando } from '../ajustes/aprobar-ajuste.js';
import { RECURSO_DE_AJUSTES } from '../ajustes/dependencias-de-ajustes.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

export interface AjusteTomado {
  ajuste: AjusteGuardado;
  lineas: LineaConFactura[];
}

/** Toma la fila del ajuste (la seguridad por bodega está ahí) y lee sus líneas. */
export async function tomarAjuste(
  dependencias: DependenciasDeSoporteYFactura,
  ajusteId: string,
): Promise<AjusteTomado> {
  const ajuste = await buscarBloqueando(dependencias, ajusteId);
  return { ajuste, lineas: await dependencias.soporteYFactura.lineas(ajuste.id) };
}

/** @throws RecursoNoEncontrado si la línea no es del ajuste. */
export function lineaDe(lineas: readonly LineaConFactura[], lineaId: string): LineaConFactura {
  const linea = lineas.find((candidata) => candidata.id === lineaId);
  if (!linea) throw new RecursoNoEncontrado('La línea del ajuste');
  return linea;
}

export interface CambioAuditado {
  ajusteId: string;
  accion: 'corregir' | 'quitar';
  operacion: string;
  /** El ajuste como estaba antes del cambio. */
  antes: AjusteDto;
  lineaIds: readonly string[];
  archivoAnterior?: HuellaDeArchivo | null;
  motivo?: string;
}

/** Una entrada en la auditoría, en la transacción en curso, con las líneas como estaban. */
export function auditarLineas(dependencias: DependenciasDeSoporteYFactura, cambio: CambioAuditado): Promise<void> {
  const { ajusteId, accion, operacion, antes, lineaIds, motivo } = cambio;
  const lineas = antes.lineas.filter(({ id }) => lineaIds.includes(id));
  return dependencias.auditoria.registrar({
    recurso: RECURSO_DE_AJUSTES,
    registroId: ajusteId,
    accion,
    anterior: { operacion, lineas, archivoAnterior: cambio.archivoAnterior ?? null },
    motivo,
  });
}

export async function respuestaDelAjuste(
  dependencias: DependenciasDeSoporteYFactura,
  datos: { ajusteId: string; vista: VistaDelKardex; avisos?: string[] },
): Promise<AjusteDto> {
  const ajuste = await dependencias.consultasDeAjustes.obtener(datos.ajusteId);
  return { ...ajusteSegunLaVista(ajuste, datos.vista), avisos: datos.avisos ?? [] };
}

/**
 * Las líneas que tocan un cambio de soporte: esa sola o, si se pide, todas las del ajuste que usan su mismo archivo y
 * tienen soporte (una sin él no tiene nada que corregir ni que retirar).
 */
export function lineasDelMismoArchivo(
  lineas: readonly LineaConFactura[],
  linea: LineaConFactura,
  tambienLasQueLoComparten: boolean,
): LineaConFactura[] {
  if (!tambienLasQueLoComparten || !linea.soporteArchivoId) return [linea];
  return lineas.filter((otra) => otra.conSoporte === true && otra.soporteArchivoId === linea.soporteArchivoId);
}

/**
 * Toma el ajuste y sus líneas con soporte: solo se corrige o se retira el de un faltante aprobado que lo tiene.
 * @throws SoporteNoCorregible
 */
export async function tomarConSoporte(
  dependencias: DependenciasDeSoporteYFactura,
  pedido: { ajusteId: string; lineaId: string; tambienLasQueLoComparten: boolean },
) {
  const tomado = await tomarAjuste(dependencias, pedido.ajusteId);
  const linea = lineaDe(tomado.lineas, pedido.lineaId);
  if (tomado.ajuste.estado !== 'aprobado' || linea.conSoporte !== true) throw new SoporteNoCorregible();
  const afectadas = lineasDelMismoArchivo(tomado.lineas, linea, pedido.tambienLasQueLoComparten);
  return { ...tomado, linea, afectadas };
}

/**
 * Toma el ajuste para responder por la factura: tiene que estar aprobado y todas las líneas, ser suyas y estar marcadas.
 * @throws RecursoNoEncontrado, FacturaNoAplica
 */
export async function tomarMarcadas(
  dependencias: DependenciasDeSoporteYFactura,
  pedido: { ajusteId: string; lineas: readonly string[] },
) {
  const tomado = await tomarAjuste(dependencias, pedido.ajusteId);
  const marcadas = pedido.lineas.map((id) => lineaDe(tomado.lineas, id));
  if (tomado.ajuste.estado !== 'aprobado' || marcadas.some((linea) => !linea.requiereFactura)) {
    throw new FacturaNoAplica();
  }
  return { ...tomado, marcadas };
}
