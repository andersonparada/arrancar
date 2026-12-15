import type { Trabajador } from '../../servicios/trabajadores.api';

export type EstadoDelFiltro = 'activos' | 'inactivos' | 'todos';

/** Lo que el usuario escribe o elige para encontrar trabajadores. */
export interface FiltrosDeTrabajadores {
  texto: string;
  estado: EstadoDelFiltro;
  /** Solo quienes tienen datos por completar (lo filtra el servidor). */
  soloIncompletos: boolean;
}

export const SIN_FILTROS: FiltrosDeTrabajadores = { texto: '', estado: 'activos', soloIncompletos: false };

const sinTildes = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Los trabajadores que cumplen los filtros, por nombre; el texto se busca en el nombre y el código. */
export function filtrarTrabajadores(trabajadores: Trabajador[], filtros: FiltrosDeTrabajadores): Trabajador[] {
  const buscado = sinTildes(filtros.texto.trim());
  return trabajadores
    .filter((trabajador) => {
      if (filtros.estado === 'activos' && !trabajador.activo) return false;
      if (filtros.estado === 'inactivos' && trabajador.activo) return false;
      return buscado === '' || sinTildes(`${trabajador.nombre} ${trabajador.codigo}`).includes(buscado);
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Cuántas personas tienen datos por completar, para avisarlo arriba de la lista. */
export const contarIncompletos = (trabajadores: Trabajador[]): number =>
  trabajadores.filter((trabajador) => trabajador.datosIncompletos && trabajador.activo).length;
