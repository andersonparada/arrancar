<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import { avisosQueSeVen, textoDeLosCruces, textoDelPago } from '../../composables/vacaciones/textos-del-goce';
import type { GoceCalculado, PagoDeVacaciones } from '../../servicios/vacaciones.api';

/** Solo en el celular, pegado a los botones: lo que no se puede dejar de ver antes de guardar. */
const props = defineProps<{ goce: GoceCalculado | null; pago: PagoDeVacaciones; fallo: string | null }>();

const dinero = computed(() => (props.goce ? textoDelPago(props.goce.pago, props.pago) : null));
const problema = computed(() => props.fallo ?? (props.goce ? textoDeLosCruces(props.goce) : null));
const avisos = computed(() => (props.goce ? avisosQueSeVen(props.goce, props.pago) : []));
</script>

<template>
  <div
    v-if="dinero || problema || avisos.length"
    class="max-h-[28dvh] space-y-1 overflow-y-auto text-sm sm:hidden"
    role="region"
    aria-label="Antes de guardar"
    tabindex="0"
  >
    <p v-if="dinero" class="tabular-nums"><span class="font-semibold">Se le paga</span> {{ dinero }}</p>
    <p v-if="problema" class="text-red-700 dark:text-red-300" role="alert">{{ problema }}</p>
    <ul v-if="avisos.length" class="space-y-1 rounded-xl bg-trigo-300/30 p-2 dark:bg-trigo-500/10">
      <li v-for="aviso in avisos" :key="aviso" class="flex gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </li>
    </ul>
  </div>
</template>
