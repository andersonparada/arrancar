<script setup lang="ts">
import { computed, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import {
  ANTERIOR_VIGENTE,
  camposDeLaContinuacion,
  opcionesDeContinuacion,
  preguntaDeContinuacion,
  TEXTO_DE_CONTINUACION,
} from '../../composables/embargos/continuacion-de-la-orden';
import { usarContinuables } from '../../composables/embargos/usar-continuables';

/** Si el juzgado redujo, aclaró o reemplazó una orden, la nueva la continúa. */
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const continuables = usarContinuables(() => edicion.value);
const elegida = computed(() => continuables.value.find(({ descuentoId }) => descuentoId === edicion.value.continuaAId));

watch(
  () => edicion.value.continuaAId,
  () => Object.assign(edicion.value, camposDeLaContinuacion(elegida.value)),
);
// Las órdenes de otra persona o clase no valen.
watch(
  () => [edicion.value.trabajadorId, edicion.value.clase],
  () => (edicion.value.continuaAId = null),
);
</script>

<template>
  <div v-if="continuables.length" class="space-y-2">
    <CampoSelector
      v-model="edicion.continuaAId"
      :etiqueta="preguntaDeContinuacion(continuables)"
      :opciones="opcionesDeContinuacion(continuables)"
    />
    <p v-if="elegida" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      {{ elegida.puedeContinuarse ? TEXTO_DE_CONTINUACION : ANTERIOR_VIGENTE }}
    </p>
  </div>
</template>
