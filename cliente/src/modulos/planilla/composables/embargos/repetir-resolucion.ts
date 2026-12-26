import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { Resolucion } from '../../servicios/embargos.tipos';
import type { EdicionDeResolucion } from './edicion-de-resolucion';

const comoFavorece = (favorecida: boolean): 'nombra' | 'favorece' => (favorecida ? 'favorece' : 'nombra');

const siONo = (valor: boolean | null): 'si' | 'no' | null => (valor === null ? null : valor ? 'si' : 'no');

/**
 * «Registrarla de nuevo»: los mismos datos y órdenes, en una resolución con su propio autor. La confirmación de que llegó
 * del juzgado se vuelve a pedir.
 */
export const edicionRepetida = (resolucion: Resolucion, hoy: string): EdicionDeResolucion => ({
  tipo: resolucion.tipo,
  numero: textoDeEdicion(resolucion.numero),
  sinNumero: resolucion.numero === null,
  fecha: resolucion.fecha,
  recibidaEl: resolucion.recibidaEl || hoy,
  recibidaPor: resolucion.recibidaPor,
  dejaDeRetenerDesde: textoDeEdicion(resolucion.dejaDeRetenerDesde),
  destinoDeLoRetenido: resolucion.destinoDeLoRetenido,
  firmeza: resolucion.firmeza,
  montoAlcanzado: textoDeEdicion(resolucion.montoAlcanzado),
  notas: textoDeEdicion(resolucion.notas),
  favoreceAEsta: siONo(resolucion.favoreceAEsta),
  otras: Object.fromEntries(resolucion.otrasOrdenes.map((o) => [o.descuentoId, comoFavorece(o.favorecida)])),
  llegoDelJuzgado: false,
});
