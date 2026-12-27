import type { ConsultaDeDescartadas, Descartadas, LineaDescartada } from '../../servicios/recepciones.api';
import { cantidadDePaginas } from '@/modulos/core/utilidades/paginacion';
import { NOMBRES_DE_CAUSA, SIN_CAUSA } from './textos-de-descarte';
import { CAUSAS_DE_RESTO } from './textos-de-resto';

const TEXTOS_DE_CAUSA = {
  ...NOMBRES_DE_CAUSA,
  sin_soporte: CAUSAS_DE_RESTO.sin_soporte.etiqueta,
  nota_de_credito: 'La cubre una nota de crédito',
} as const;

export const DESCARTADAS_POR_PAGINA = 50;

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
  limite: DESCARTADAS_POR_PAGINA,
});

/** Si la página quedó vacía (se devolvió su última línea), la última que existe; si no, `null`. */
export function paginaALaQueVolver({ lineas, total, pagina, limite }: Descartadas): number | null {
  if (lineas.length || pagina <= 1) return null;
  return Math.min(pagina - 1, cantidadDePaginas(total, limite));
}

export const opcionesDeProveedores = (proveedores: Descartadas['proveedores']) => [
  { valor: '', texto: 'Todos los proveedores' },
  ...[...proveedores]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre })),
];

/** De una línea puede haber varios restos descartados. */
export const claveDeDescartada = ({ lineaId, restoId }: Pick<LineaDescartada, 'lineaId' | 'restoId'>): string =>
  restoId ?? lineaId;

/** La causa que quedó, o por qué falta; nada si la línea no la lleva. */
export function textoDeCausa({ causa, sinCausa }: Pick<LineaDescartada, 'causa' | 'sinCausa'>): string | null {
  if (causa) return TEXTOS_DE_CAUSA[causa];
  return sinCausa ? SIN_CAUSA : null;
}
