import { reactive } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiDocumentos, type Documento } from '../../servicios/documentos.api';
import { conOpcionVacia, opcionesDeSalidasCorregibles } from './opciones-de-salidas-corregibles';

/**
 * Las salidas de un artículo en una bodega, para elegir la que corrige un error de registro. Se piden una vez por
 * artículo y bodega, la primera vez que una línea las necesita. Sin `existencias.ver` el servidor no las da.
 */
export function usarSalidasCorregibles() {
  const avisos = usarAvisos();
  const puedeVer = usarSesion().puede('inventarios.existencias.ver');
  const porArticulo = reactive<Record<string, Documento[]>>({});
  const enCamino = new Set<string>();
  const clave = (articuloId: string, bodegaId: string) => `${articuloId}|${bodegaId}`;

  async function cargar(articuloId: string | null, bodegaId: string | null): Promise<void> {
    if (!puedeVer || !articuloId || !bodegaId) return;
    const llave = clave(articuloId, bodegaId);
    if (porArticulo[llave] || enCamino.has(llave)) return;
    enCamino.add(llave);
    try {
      porArticulo[llave] = await apiDocumentos.listar({ articuloId, bodegaId, estado: 'vigente' });
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las salidas del artículo.');
    } finally {
      enCamino.delete(llave);
    }
  }

  function opciones(articuloId: string | null, bodegaId: string | null, loteId: string | null) {
    const documentos = articuloId && bodegaId ? (porArticulo[clave(articuloId, bodegaId)] ?? []) : [];
    return conOpcionVacia(opcionesDeSalidasCorregibles(documentos, articuloId, loteId));
  }

  return { puedeVer, cargar, opciones };
}
