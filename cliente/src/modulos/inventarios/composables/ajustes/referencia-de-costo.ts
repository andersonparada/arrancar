import { watch, type Ref } from 'vue';
import type { EdicionDeAjuste, EdicionDeLineaDeAjuste } from './edicion-de-ajuste';

/** La última consulta de cada línea: una respuesta tardía de otra fecha, artículo o causa no cuenta. */
const ultimaConsulta = new WeakMap<object, symbol>();

type Consultar = (articuloId: string, fecha: string) => Promise<{ hayReferencia: boolean }>;

/**
 * Anota en la línea de un sobrante si el artículo ya tiene costo de referencia. Si lo tiene, lo escrito a mano se
 * borra: el costo lo pone el sistema. Si no se puede saber, se pide.
 */
export async function anotarReferencia(linea: EdicionDeLineaDeAjuste, fecha: string, consultar: Consultar) {
  const consulta = Symbol('consulta');
  ultimaConsulta.set(linea, consulta);
  linea.referenciaDeCosto = undefined;
  const { articuloId } = linea;
  if (linea.causa !== 'sobrante' || !articuloId || !fecha) return;
  const hay = await consultar(articuloId, fecha).then(
    (respuesta) => respuesta.hayReferencia,
    () => false,
  );
  if (ultimaConsulta.get(linea) !== consulta) return;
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
