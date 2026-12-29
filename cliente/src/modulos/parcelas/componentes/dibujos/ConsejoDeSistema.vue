<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { NOMBRES_DE_SISTEMA, type Consejo } from '../../composables/dibujos/sistemas';

const props = defineProps<{ consejo: Consejo | null; problema: string | null }>();
const emit = defineEmits<{ seguir: [accion: NonNullable<Consejo['accion']>] }>();

const boton = computed(() => {
  const accion = props.consejo?.accion;
  if (!accion) return null;
  return accion.tipo === 'voltear' ? 'Voltear X e Y' : `Ver como ${NOMBRES_DE_SISTEMA[accion.sistema]}`;
});
</script>

<template>
  <div
    v-if="consejo || problema"
    role="alert"
    class="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
  >
    <p v-if="problema">{{ problema }}</p>
    <p v-if="consejo">{{ consejo.texto }}</p>
    <BotonBase v-if="consejo?.accion" variante="secundario" pequeno @click="emit('seguir', consejo.accion)">
      {{ boton }}
    </BotonBase>
  </div>
</template>
