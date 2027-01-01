import { reactive } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiExistencias } from '../../servicios/existencias.api';
import { cantidadesPorLote } from './opciones-de-renglon';

const clave = (articuloId: string, bodegaId: string) => `${articuloId}|${bodegaId}`;

/**
 * Qué lotes de un artículo tienen existencia en una bodega, para proponer en las salidas solo lotes de los que hay.
 * Se piden una vez por artículo y bodega. Sin `existencias.ver` el servidor no las da y no se propone ningún lote:
 * el usuario elige el suyo.
 */
export function usarExistenciasDeLotes() {
  const avisos = usarAvisos();
  const puedeVerExistencias = usarSesion().puede('inventarios.existencias.ver');
  const porArticuloYBodega = reactive<Record<string, Map<string, string>>>({});

  /** Devuelve `true` si las existencias quedaron cargadas (o ya lo estaban); `false` si no se pudieron traer. */
  async function cargar(articuloId: string | null, bodegaId: string | null): Promise<boolean> {
    if (!puedeVerExistencias || !articuloId || !bodegaId) return false;
    if (porArticuloYBodega[clave(articuloId, bodegaId)]) return true;
    try {
      const existencias = await apiExistencias.listar({ articuloId, bodegaId });
      porArticuloYBodega[clave(articuloId, bodegaId)] = cantidadesPorLote(existencias);
      return true;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las existencias por lote.');
      return false;
    }
  }

  /** `null` mientras no se sepa (sin bodega, sin permiso o sin cargar). */
  const cantidades = (articuloId: string | null, bodegaId: string | null): Map<string, string> | null =>
    articuloId && bodegaId ? (porArticuloYBodega[clave(articuloId, bodegaId)] ?? null) : null;

  const conExistencia = (articuloId: string | null, bodegaId: string | null): Set<string> =>
    new Set(cantidades(articuloId, bodegaId)?.keys() ?? []);

  /** Sin `existencias.ver` no se puede saber si un lote tiene existencia. */
  return { cargar, cantidades, conExistencia, puedeVer: puedeVerExistencias };
}
