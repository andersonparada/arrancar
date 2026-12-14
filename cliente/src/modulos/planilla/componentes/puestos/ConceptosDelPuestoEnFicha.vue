<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { textoDelConcepto } from '../../composables/puestos/detalles-de-puesto';
import type { Puesto } from '../../servicios/puestos.api';

/** Los conceptos que el puesto propone y los que el sistema agrega solo. Sin `montos.ver`, no se muestran los valores. */
const props = defineProps<{ puesto: Puesto; verMontos: boolean }>();
const conceptos = computed(() => [...props.puesto.conceptos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
</script>

<template>
  <TarjetaBase>
    <h2 class="text-base font-semibold">Conceptos por omisión</h2>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Al contratar a alguien en este puesto, su condición los trae ya puestos; luego se ajustan por persona.
    </p>
    <p v-if="!conceptos.length" class="mt-3 text-sm text-tierra-600 dark:text-tierra-300">
      El puesto no propone conceptos.
    </p>
    <ul v-else class="mt-3 divide-y divide-tierra-100 dark:divide-tierra-700">
      <li
        v-for="concepto in conceptos"
        :key="concepto.conceptoId"
        class="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between"
      >
        <span class="font-medium">{{ concepto.nombre }}</span>
        <span v-if="verMontos" class="text-sm text-tierra-600 dark:text-tierra-300">{{
          textoDelConcepto(concepto)
        }}</span>
      </li>
    </ul>
    <template v-if="puesto.conceptosDeSistema.length">
      <h3 class="mt-4 text-sm font-semibold">Los pone el sistema al calcular</h3>
      <ul class="mt-1 list-inside list-disc text-sm text-tierra-700 dark:text-tierra-200">
        <li v-for="concepto in puesto.conceptosDeSistema" :key="concepto.claveDeSistema">{{ concepto.nombre }}</li>
      </ul>
    </template>
  </TarjetaBase>
</template>
