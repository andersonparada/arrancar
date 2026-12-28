<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { lineaNueva, totalDeLineas, type LineaDeLote } from '../../composables/cabezas/lineas-de-lote';
import { textoDeCabezas } from '../../composables/cabezas/lotes-por-cabezas';

/** Los renglones de una compra o venta de cabezas: de qué lote, qué son y cuántas. */
defineProps<{
  lotes: { valor: string | null; texto: string }[];
  /** Lo que se puede elegir en «Qué son» según el lote del renglón. */
  categoriasDe: (loteId: string | null) => { valor: string; texto: string }[];
  error?: string;
  /** Lo que está mal en las cabezas de un renglón (p. ej. más de las que quedan). */
  errorDeCabezas?: (linea: LineaDeLote) => string;
}>();
const emit = defineEmits<{ lote: [loteId: string | null] }>();
const lineas = defineModel<LineaDeLote[]>({ required: true });

function cambiarDeLote(linea: LineaDeLote): void {
  linea.categoria = null;
  emit('lote', linea.loteId);
}
const quitar = (clave: number) => (lineas.value = lineas.value.filter((linea) => linea.clave !== clave));
</script>

<template>
  <div class="space-y-3">
    <ul class="space-y-3">
      <li
        v-for="linea in lineas"
        :key="linea.clave"
        class="grid grid-cols-1 gap-3 rounded-xl border border-tierra-200 p-3 sm:grid-cols-[2fr_2fr_1fr_auto] dark:border-tierra-700"
      >
        <CampoSelector
          v-model="linea.loteId"
          etiqueta="Lote"
          :opciones="lotes"
          @update:model-value="cambiarDeLote(linea)"
        />
        <CampoSelector v-model="linea.categoria" etiqueta="Qué son" :opciones="categoriasDe(linea.loteId)" />
        <CampoTexto
          v-model="linea.cabezas"
          etiqueta="Cabezas"
          modo-de-entrada="numeric"
          autocompletar="off"
          :error="errorDeCabezas?.(linea) || undefined"
        />
        <div class="flex items-end">
          <BotonBase
            variante="fantasma"
            :icono="Trash2"
            :deshabilitado="lineas.length === 1"
            class="min-h-11"
            @click="quitar(linea.clave)"
          >
            Quitar
          </BotonBase>
        </div>
      </li>
    </ul>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <BotonBase variante="secundario" :icono="Plus" class="min-h-11" @click="lineas = [...lineas, lineaNueva()]">
        Agregar renglón
      </BotonBase>
      <p class="text-sm font-medium" role="status">Total: {{ textoDeCabezas(totalDeLineas(lineas)) }}</p>
    </div>
  </div>
</template>
