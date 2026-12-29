import { computed, type Ref } from 'vue';
import type { CatalogoConOpciones } from '../opciones-de-venta';
import { usarPreguntaDeOpciones } from '../usar-pregunta-de-opciones';
import type { LineaEnFactura } from './edicion-de-factura';
import { cantidadDelRenglon, opcionesDelRenglon, problemaDeOpciones } from './opciones-de-factura';

/** La hoja de opciones de los renglones de la factura y lo que falta elegir en ellos. */
export function usarOpcionesDeFactura(catalogo: () => CatalogoConOpciones, lineas: Ref<LineaEnFactura[]>) {
  const hoja = usarPreguntaDeOpciones(catalogo);
  const renglones = computed(() => lineas.value.map((linea) => opcionesDelRenglon(catalogo(), linea)));

  function elegir(indice: number): void {
    const linea = lineas.value[indice]!;
    hoja.preguntar(linea.productoId ?? '', {
      cantidad: cantidadDelRenglon(linea),
      anterior: linea.preparados?.[0],
      alConfirmar: (preparado) => (lineas.value[indice] = { ...lineas.value[indice]!, preparados: [preparado] }),
    });
  }

  return { ...hoja, elegir, renglones, problema: computed(() => problemaDeOpciones(renglones.value)) };
}
