import { computed, type Ref, type WritableComputedRef } from 'vue';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import type { EdicionDeFormatoDeCheque } from './edicion-de-formato-de-cheque';

/**
 * El formato de la edición como referencia que se puede escribir: el editor lo recibe con `v-model` y todo lo que
 * mueve (arrastre, flechas, deshacer…) debe llegar a `edicion.formato`. Un `computed` de solo lectura lo descartaría.
 */
export function formatoEditable(edicion: Ref<EdicionDeFormatoDeCheque>): WritableComputedRef<FormatoDeCheque | null> {
  return computed({
    get: () => edicion.value.formato,
    set: (valor) => {
      edicion.value.formato = valor;
    },
  });
}
