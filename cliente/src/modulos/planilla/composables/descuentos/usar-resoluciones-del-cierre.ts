import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiEmbargos } from '../../servicios/embargos.api';
import { resolucionPreelegida } from '../embargos/avisos-de-la-orden';
import { eligeResolucion, type EdicionDeCierre } from './cierre-de-descuento';

/** Trae las resoluciones de la orden que se va a terminar; si hay un solo levantamiento de su ficha, lo deja elegido. */
export function usarResolucionesDelCierre(edicion: Ref<EdicionDeCierre>) {
  const avisos = usarAvisos();

  return async function cargar(): Promise<void> {
    const actual = edicion.value;
    if (!actual.abierta || !eligeResolucion(actual)) return;
    try {
      const { resoluciones } = await apiEmbargos.resoluciones(actual.descuento!.id);
      if (edicion.value !== actual) return;
      actual.resoluciones = resoluciones;
      actual.resolucionId = resolucionPreelegida(resoluciones, actual.descuento!.id) ?? actual.resolucionId;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las resoluciones.');
    }
  };
}
