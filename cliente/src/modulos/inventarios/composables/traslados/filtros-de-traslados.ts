import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Documento, FiltrosDeDocumentos } from '../../servicios/documentos.api';
import { filtrosSinVacios } from '../compartido/opciones-de-filtro';

/** Cómo se ve la lista: lo que falta recibir es lo que más se necesita, por eso es lo primero. */
export type SituacionDeTraslado = 'en_transito' | 'recibido' | 'anulado' | 'todos';

export const ETIQUETAS_DE_SITUACION: Record<SituacionDeTraslado, string> = {
  en_transito: 'En tránsito (por recibir)',
  recibido: 'Recibidos',
  anulado: 'Anulados',
  todos: 'Todos',
};

/** Lo que el usuario elige para filtrar; vacío o `null` es «todos». */
export interface FiltrosDeLaListaDeTraslados {
  situacion: SituacionDeTraslado;
  origenId: string | null;
  destinoId: string | null;
  desde: string;
  hasta: string;
}

export const SIN_FILTROS_DE_TRASLADOS: FiltrosDeLaListaDeTraslados = {
  situacion: 'en_transito',
  origenId: null,
  destinoId: null,
  desde: '',
  hasta: '',
};

export const opcionesDeSituacion: OpcionDeRegistro[] = (
  Object.entries(ETIQUETAS_DE_SITUACION) as [SituacionDeTraslado, string][]
).map(([valor, texto]) => ({ valor, texto }));

const PORQUE_LA_SITUACION: Record<SituacionDeTraslado, FiltrosDeDocumentos> = {
  en_transito: { estado: 'vigente', estadoDeTraslado: 'en_transito' },
  recibido: { estado: 'vigente', estadoDeTraslado: 'recibido' },
  anulado: { estado: 'anulado' },
  todos: {},
};

/** Lo que se pide al servidor: siempre las salidas (una por traslado) y, de la situación, estado y tránsito. */
export function filtrosDeLaConsulta(filtros: FiltrosDeLaListaDeTraslados): FiltrosDeDocumentos {
  return filtrosSinVacios({
    clase: 'salida_de_traslado',
    ...PORQUE_LA_SITUACION[filtros.situacion],
    bodegaId: filtros.origenId,
    bodegaDeDestinoId: filtros.destinoId,
    desde: filtros.desde,
    hasta: filtros.hasta,
  }) as FiltrosDeDocumentos;
}

/** ¿Hay algo distinto de lo que se ve al abrir la pantalla? */
export const hayFiltrosDeTraslados = (filtros: FiltrosDeLaListaDeTraslados): boolean =>
  (Object.keys(filtros) as (keyof FiltrosDeLaListaDeTraslados)[]).some(
    (campo) => filtros[campo] !== SIN_FILTROS_DE_TRASLADOS[campo],
  );

/** La marca de la tarjeta: en qué quedó el traslado. */
export function marcaDelTraslado(documento: Pick<Documento, 'estado' | 'estadoDeTraslado'>): string {
  if (documento.estado === 'anulado') return 'Anulado';
  return documento.estadoDeTraslado === 'en_transito' ? 'En tránsito' : 'Recibido';
}

/** ¿Falta que el destino lo reciba? Solo el traslado vigente en tránsito. */
export const estaPorRecibir = (documento: Pick<Documento, 'estado' | 'estadoDeTraslado'>): boolean =>
  documento.estado === 'vigente' && documento.estadoDeTraslado === 'en_transito';
