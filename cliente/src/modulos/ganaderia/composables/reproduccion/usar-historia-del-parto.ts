import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiReproduccion } from '../../servicios/reproduccion.api';
import type { EdicionDeParto } from './edicion-de-parto';

/**
 * Trae los servicios y los partos de la madre de la ventana recién abierta, para proponer de qué servicio viene el
 * parto. Si entre tanto se abrió la de otra hembra, la respuesta se descarta.
 */
export async function traerHistoriaDeLaMadre(edicion: Ref<EdicionDeParto>): Promise<void> {
  const madreId = edicion.value.madre?.id;
  if (!madreId) return;
  try {
    const { servicios, partos } = await apiReproduccion.deLaHembra(madreId);
    if (edicion.value.madre?.id === madreId) edicion.value.historia = { servicios, partos };
  } catch {
    usarAvisos().error('No se pudieron traer los servicios de la madre. Cierre la ventana y vuelva a abrirla.');
  }
}
