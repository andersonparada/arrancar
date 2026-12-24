import { watch, type Ref } from 'vue';
import type { EdicionDeAjuste, EdicionDeLineaDeAjuste } from './edicion-de-ajuste';

type Consultar = (articuloId: string, fecha: string) => Promise<{ hayReferencia: boolean }>;

/**
 * Anota en la línea de un sobrante si el artículo ya tiene costo de referencia. Si lo tiene, lo escrito a mano se
 * borra: el costo lo pone el sistema. Si no se puede saber, se pide.
 */
export async function anotarReferencia(linea: EdicionDeLineaDeAjuste, fecha: string, consultar: Consultar) {
  linea.referenciaDeCosto = undefined;
  const { articuloId } = linea;
  if (linea.causa !== 'sobrante' || !articuloId || !fecha) return;
  const hay = await consultar(articuloId, fecha).then(
    (respuesta) => respuesta.hayReferencia,
    () => false,
  );
  if (linea.articuloId !== articuloId || linea.causa !== 'sobrante') return;
  linea.referenciaDeCosto = hay ? 'hay' : 'no_hay';
  if (hay) linea.costoTotal = '';
}

/** Vuelve a preguntar cuando cambian la fecha, un artículo o una causa. */
export function usarReferenciasDeCosto(edicion: Ref<EdicionDeAjuste>, consultar: Consultar): void {
  watch(
    () => [edicion.value.fecha, ...edicion.value.lineas.map((l) => `${l.articuloId}|${l.causa}`)].join(),
    () => edicion.value.lineas.forEach((linea) => void anotarReferencia(linea, edicion.value.fecha, consultar)),
  );
}
