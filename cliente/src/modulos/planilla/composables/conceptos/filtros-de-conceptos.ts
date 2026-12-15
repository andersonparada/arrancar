import type { Concepto, TipoDeConcepto } from '../../servicios/conceptos.api';
import { ORDEN_DE_TIPOS } from './naturalezas';

/** Lo que el usuario escribe o elige para encontrar conceptos. */
export interface FiltrosDeConceptos {
  texto: string;
  tipo: TipoDeConcepto | null;
  /** Mostrar también los inactivos. */
  conInactivos: boolean;
}

export const SIN_FILTROS: FiltrosDeConceptos = { texto: '', tipo: null, conInactivos: false };

const sinTildes = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Los conceptos que cumplen los filtros: el texto se busca en el código, el nombre y el nombre del recibo. */
export function filtrarConceptos(conceptos: Concepto[], filtros: FiltrosDeConceptos): Concepto[] {
  const buscado = sinTildes(filtros.texto.trim());
  return conceptos.filter((concepto) => {
    if (!filtros.conInactivos && !concepto.activo) return false;
    if (filtros.tipo !== null && concepto.tipo !== filtros.tipo) return false;
    if (buscado === '') return true;
    return sinTildes(`${concepto.codigo} ${concepto.nombre} ${concepto.nombreEnRecibo ?? ''}`).includes(buscado);
  });
}

/** El orden del recibo: primero el tipo (ingresos, descuentos…), luego el número de orden y por último el nombre. */
export function ordenarConceptos(conceptos: Concepto[]): Concepto[] {
  return [...conceptos].sort(
    (a, b) =>
      ORDEN_DE_TIPOS.indexOf(a.tipo) - ORDEN_DE_TIPOS.indexOf(b.tipo) ||
      a.ordenEnRecibo - b.ordenEnRecibo ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}

/** El orden que sigue al último del recibo, de diez en diez para poder intercalar después. */
export function ordenSugerido(conceptos: Concepto[]): number {
  const mayor = conceptos.reduce((max, concepto) => Math.max(max, concepto.ordenEnRecibo), 0);
  return mayor + 10;
}
