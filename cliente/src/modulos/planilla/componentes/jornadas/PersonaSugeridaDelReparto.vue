<script setup lang="ts">
import { computed } from 'vue';
import { Check, Plus } from 'lucide-vue-next';
import { tieneElDiaCompleto, type ParteEnEdicion } from '../../composables/jornadas/edicion-de-reparto';
import type { PersonaSugerida } from '../../servicios/jornadas.api';
import ControlesDeLaParte from './ControlesDeLaParte.vue';

/** Una persona propuesta: un toque la pone con un día, otro con medio y el siguiente la quita. */
const props = defineProps<{
  persona: PersonaSugerida;
  parte?: ParteEnEdicion;
  unidad: string | null;
  hayUnidades: boolean;
  errores?: Record<string, string>;
}>();
const emit = defineEmits<{ tocar: [] }>();

const completa = computed(() => !props.parte && tieneElDiaCompleto(props.persona));
const estado = computed(() => {
  if (completa.value) return 'Ya tiene un día en otra jornada o novedad';
  if (props.parte) return props.parte.jornales === '1' ? 'Un día' : 'Medio día';
  return props.persona.estuvoEnLaUltima ? 'Estuvo en las últimas jornadas' : 'Toque para ponerla';
});
</script>

<template>
  <div
    class="rounded-2xl bg-white p-3 ring-1 dark:bg-tierra-800/60"
    :class="parte ? 'ring-2 ring-campo-600' : 'ring-tierra-200/70 dark:ring-tierra-700'"
  >
    <button
      type="button"
      class="flex min-h-12 w-full items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none disabled:opacity-50"
      :aria-pressed="!!parte"
      :disabled="completa"
      @click="emit('tocar')"
    >
      <component :is="parte ? Check : Plus" class="size-5 shrink-0" aria-hidden="true" />
      <span class="min-w-0">
        <span class="block truncate font-medium">{{ persona.nombre }}</span>
        <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ persona.codigo }} · {{ estado }}</span>
      </span>
    </button>
    <ControlesDeLaParte
      v-if="parte"
      class="mt-2"
      :model-value="parte"
      :etiqueta="persona.nombre"
      :unidad="unidad"
      :hay-unidades="hayUnidades"
      :errores="errores"
    />
  </div>
</template>
