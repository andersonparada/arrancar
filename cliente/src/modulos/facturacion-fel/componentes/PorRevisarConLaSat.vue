<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { CruceConLaSat } from '../servicios/solicitudes.api';

/** Lo que el cruce no pudo dar por aceptado, para buscarlo en la Agencia Virtual. */
defineProps<{ porRevisar: CruceConLaSat['porRevisar'] }>();
</script>

<template>
  <TarjetaBase class="mb-4 space-y-2" role="status">
    <h2 class="font-semibold">Búsquelas en la Agencia Virtual de la SAT</h2>
    <ul class="space-y-1 text-sm">
      <li v-for="una in porRevisar" :key="una.solicitudId" class="wrap-anywhere">
        <span class="font-medium">{{ una.documento }}</span
        >: {{ una.motivo }}
      </li>
    </ul>
  </TarjetaBase>
</template>
