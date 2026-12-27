<script setup lang="ts">
import { computed } from 'vue';
import { textoDelFaltante } from '../../composables/embargos/correccion-de-clase';
import { usarVistaDeLaClase } from '../../composables/embargos/usar-vista-de-la-clase';

/** Lo que faltó retener en las planillas anteriores, antes de pedir el cambio. */
const props = defineProps<{
  descuentoId: string;
  alimentosAtrasadosDesde?: string | undefined;
  indemnizacion: 'si' | 'no';
}>();
const { vista } = usarVistaDeLaClase(() => ({ ...props }));
const texto = computed(() => (vista.value ? textoDelFaltante(vista.value.faltante) : null));
</script>

<template>
  <p
    v-if="texto"
    role="status"
    class="rounded-xl bg-amber-100 p-3 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
  >
    {{ texto }}
  </p>
</template>
