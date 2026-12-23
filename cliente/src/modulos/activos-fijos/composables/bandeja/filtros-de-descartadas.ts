import { cantidadDePaginas } from '@/modulos/core/utilidades/paginacion';
import type { ConsultaDeDescartadas, Descartadas } from '../../servicios/bandeja.api';

/** El texto vacío significa «sin filtrar». */
export interface FiltrosDeDescartadas {
  desde: string;
  hasta: string;
  proveedorId: string;
}

export const sinFiltros = (): FiltrosDeDescartadas => ({ desde: '', hasta: '', proveedorId: '' });

export const hayFiltros = (filtros: FiltrosDeDescartadas): boolean => Object.values(filtros).some(Boolean);

export const errorDeFechas = ({ desde, hasta }: FiltrosDeDescartadas): string | undefined =>
  desde && hasta && hasta < desde ? 'No puede ser anterior a «Emitidas desde».' : undefined;

export const consultaDeDescartadas = (filtros: FiltrosDeDescartadas, pagina: number): ConsultaDeDescartadas => ({
  desde: filtros.desde || undefined,
  hasta: filtros.hasta || undefined,
  proveedorId: filtros.proveedorId || undefined,
  pagina,
});

/** Si la página quedó vacía (se devolvió su última línea), la última que existe; si no, `null`. */
export function paginaALaQueVolver({ lineas, total, pagina, porPagina }: Descartadas): number | null {
  if (lineas.length || pagina <= 1) return null;
  return Math.min(pagina - 1, cantidadDePaginas(total, porPagina));
}

export const opcionesDeProveedores = (proveedores: Descartadas['proveedores']) => [
  { valor: '', texto: 'Todos los proveedores' },
  ...[...proveedores]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre })),
];
