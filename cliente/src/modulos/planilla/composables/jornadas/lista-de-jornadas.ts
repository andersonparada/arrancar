import type { Jornada } from '../../servicios/jornadas.api';
import { ordenarJornadas } from './situaciones';

export interface FiltrosDeJornadas {
  cuadrillaId: string | null;
  soloSinRepartir: boolean;
  conAnuladas: boolean;
}

export const SIN_FILTROS_DE_JORNADAS: FiltrosDeJornadas = {
  cuadrillaId: null,
  soloSinRepartir: false,
  conAnuladas: false,
};

/** Las recientes más las que siguen sin repartir desde antes, sin repetir. */
export function unirJornadas(recientes: Jornada[], pendientes: Jornada[]): Jornada[] {
  const vistas = new Set(recientes.map((j) => j.id));
  return [...recientes, ...pendientes.filter((j) => !vistas.has(j.id))];
}

export function filtrarJornadas(jornadas: Jornada[], filtros: FiltrosDeJornadas): Jornada[] {
  return ordenarJornadas(
    jornadas
      .filter((j) => filtros.conAnuladas || j.estado === 'vigente')
      .filter((j) => !filtros.soloSinRepartir || j.situacion === 'sin_repartir')
      .filter((j) => filtros.cuadrillaId === null || j.cuadrillaId === filtros.cuadrillaId),
  );
}

/** Las cuadrillas que aparecen en la lista, para filtrar por una, por nombre. */
export function cuadrillasDeLaLista(jornadas: Jornada[]) {
  const nombres = new Map(jornadas.flatMap((j) => (j.cuadrilla ? [[j.cuadrillaId, j.cuadrilla] as const] : [])));
  const ordenadas = [...nombres].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  return [{ valor: null, texto: 'Todas las cuadrillas' }, ...ordenadas.map(([valor, texto]) => ({ valor, texto }))];
}
