import type { Puesto, TipoDePago } from '../../servicios/puestos.api';

/** Lo que el usuario escribe o elige para encontrar puestos. */
export interface FiltrosDePuestos {
  texto: string;
  tipoDePago: TipoDePago | null;
  /** Mostrar también los inactivos. */
  conInactivos: boolean;
}

export const SIN_FILTROS: FiltrosDePuestos = { texto: '', tipoDePago: null, conInactivos: false };

const sinTildes = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Los puestos que cumplen los filtros, por nombre; el texto se busca en el nombre y el departamento. */
export function filtrarPuestos(puestos: Puesto[], filtros: FiltrosDePuestos): Puesto[] {
  const buscado = sinTildes(filtros.texto.trim());
  return puestos
    .filter((puesto) => {
      if (!filtros.conInactivos && !puesto.activo) return false;
      if (filtros.tipoDePago !== null && puesto.tipoDePago !== filtros.tipoDePago) return false;
      return buscado === '' || sinTildes(`${puesto.nombre} ${puesto.departamentoNombre ?? ''}`).includes(buscado);
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
