<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ModoDelDestino } from '../../composables/ciclos/campo-de-destino';

/**
 * El «Destino» del ciclo, solo donde aplica. Una vez a la vista se queda mientras no cambie el cultivo, aunque se quite
 * lo elegido; en los demás cultivos anuales se abre con «Elegir destino».
 */
const props = defineProps<{
  modo: ModoDelDestino;
  cultivoId: string | null;
  opciones: OpcionDeRegistro[];
  error?: string;
}>();
const destino = defineModel<string | null>({ required: true });
const mostradoPara = ref<string | null>(null);
const raiz = ref<HTMLElement | null>(null);

watchEffect(() => {
  if (destino.value || props.modo === 'campo') mostradoPara.value = props.cultivoId;
});
const visible = computed(
  () =>
    !!destino.value ||
    !!props.error ||
    props.modo === 'campo' ||
    (mostradoPara.value !== null && mostradoPara.value === props.cultivoId),
);

async function abrir(): Promise<void> {
  mostradoPara.value = props.cultivoId;
  await nextTick();
  raiz.value?.querySelector('button')?.focus();
}
</script>

<template>
  <div v-if="visible || modo === 'enlace'" ref="raiz">
    <CampoSelector v-if="visible" v-model="destino" etiqueta="Destino" :opciones="opciones" :error="error" />
    <button
      v-else
      type="button"
      class="min-h-10 rounded text-sm font-medium text-campo-800 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none sm:mt-7 dark:text-campo-300"
      @click="abrir"
    >
      Elegir destino
    </button>
  </div>
</template>
