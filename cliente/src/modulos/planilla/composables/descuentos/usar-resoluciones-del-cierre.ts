import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiEmbargos } from '../../servicios/embargos.api';
import { eligeResolucion, type EdicionDeCierre } from './cierre-de-descuento';

/** Trae las resoluciones de la orden que se va a terminar; si hay una sola que sirve, la deja elegida. */
export function usarResolucionesDelCierre(edicion: Ref<EdicionDeCierre>) {
  const avisos = usarAvisos();

  return async function cargar(): Promise<void> {
    const actual = edicion.value;
    if (!actual.abierta || !eligeResolucion(actual)) return;
    try {
      const { resoluciones } = await apiEmbargos.resoluciones(actual.descuento!.id);
      if (edicion.value !== actual) return;
      actual.resoluciones = resoluciones;
      const sirven = resoluciones.filter(({ sirveParaTerminar }) => sirveParaTerminar);
      if (sirven.length === 1) actual.resolucionId = sirven[0]!.id;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las resoluciones.');
    }
  };
}
