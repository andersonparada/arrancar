<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { textoDelCambioDeClase, textoDelFaltante } from '../../composables/embargos/correccion-de-clase';
import { detallesDeLaClaseRevisada } from '../../composables/embargos/lo-revisado';
import type { ClaseRevisada } from '../../servicios/embargos-de-clase.tipos';

/** Lo que ve quien va a autorizar un cambio de clase: el dinero, a quién va, lo que faltó y los cambios de antes. */
const props = defineProps<{ revisado: ClaseRevisada }>();
const faltante = computed(() => (props.revisado.faltante ? textoDelFaltante(props.revisado.faltante) : null));
</script>

<template>
  <section class="space-y-2">
    <DatosDelRegistro :detalles="detallesDeLaClaseRevisada(revisado)" />
    <p v-if="faltante" class="rounded-xl bg-amber-100 p-3 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
      {{ faltante }}
    </p>
    <p v-for="cambio in revisado.cambiosAnteriores" :key="cambio.autorizadoEl">{{ textoDelCambioDeClase(cambio) }}</p>
  </section>
</template>
