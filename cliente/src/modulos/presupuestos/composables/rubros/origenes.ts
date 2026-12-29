import { normalizarTexto } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { MedidaDeRubro, Origenes, OrigenesDeRubro, SolicitudDeOrigenes } from '../../servicios/rubros.api';

export interface OpcionDeOrigen {
  id: string;
  texto: string;
}

/** Cómo se llama el botón, sin nombrar lo que la cuenta no tiene; `null` si no hay nada que ligar. */
export function tituloDeOrigenes(cuentas: boolean, conceptos: boolean): string | null {
  if (cuentas && conceptos) return 'Cuentas y conceptos';
  if (cuentas) return 'Cuentas contables';
  return conceptos ? 'Conceptos de gasto' : null;
}

/** El botón de un rubro según lo que mide: un ingreso solo lleva cuentas; una compra o inversión, solo conceptos. */
export function tituloParaRubro(mide: MedidaDeRubro, activos: { cuentas: boolean; conceptos: boolean }): string | null {
  const cuentas = activos.cuentas && (mide === 'gasto' || mide === 'ingreso');
  const conceptos = activos.conceptos && mide !== 'ingreso' && mide !== 'solo_dinero';
  return tituloDeOrigenes(cuentas, conceptos);
}

const porTexto = (a: OpcionDeOrigen, b: OpcionDeOrigen) => a.texto.localeCompare(b.texto, 'es');

export const opcionesDeCuentas = (o: Origenes): OpcionDeOrigen[] =>
  o.cuentas.map((c) => ({ id: c.id, texto: `${c.nombre} (${c.codigo})` })).sort(porTexto);

export const opcionesDeConceptos = (o: Origenes): OpcionDeOrigen[] =>
  o.conceptos.map((c) => ({ id: c.id, texto: c.nombre })).sort(porTexto);

/** Lo ya ligado se ofrece aunque ya no se pueda elegir de nuevo, para poder quitarlo. */
export function juntar(disponibles: OpcionDeOrigen[], ligadas: OpcionDeOrigen[]): OpcionDeOrigen[] {
  const conocidas = new Set(disponibles.map((o) => o.id));
  return [...disponibles, ...ligadas.filter((o) => !conocidas.has(o.id))].sort(porTexto);
}

export const filtrar = (opciones: OpcionDeOrigen[], buscado: string): OpcionDeOrigen[] =>
  opciones.filter((o) => normalizarTexto(o.texto).includes(normalizarTexto(buscado.trim())));

/** Solo se manda la lista que el rubro admite. */
export function solicitudDeOrigenes(
  admite: OrigenesDeRubro['admite'],
  marcadas: { cuentas: string[]; conceptos: string[] },
  motivo: string,
): SolicitudDeOrigenes {
  return {
    ...(admite.cuentas ? { cuentaIds: marcadas.cuentas } : {}),
    ...(admite.conceptos ? { conceptoIds: marcadas.conceptos } : {}),
    motivo: motivo.trim() || null,
  };
}
