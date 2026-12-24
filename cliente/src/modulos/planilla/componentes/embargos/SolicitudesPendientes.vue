<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { textoDeLoPendiente, vigenciaDeLoPendiente } from '../../composables/descuentos/detalles-del-embargo';
import { RUTA_DE_LA_BANDEJA } from '../../composables/embargos/resultado-por-autorizar';
import type { SolicitudPendiente } from '../../servicios/embargos.tipos';

/** Lo que ya se pidió sobre una orden y espera a otra persona. */
defineProps<{ pendientes: SolicitudPendiente[] | undefined }>();
</script>

<template>
  <p v-if="pendientes?.length" class="rounded-lg bg-trigo-300/30 p-2 text-xs dark:bg-trigo-500/10" role="status">
    <span class="font-semibold">Por autorizar:</span> {{ textoDeLoPendiente(pendientes) }}.
    {{ vigenciaDeLoPendiente(pendientes) }}
    <RouterLink :to="RUTA_DE_LA_BANDEJA" class="font-medium underline">Ver autorizaciones</RouterLink>
  </p>
</template>
