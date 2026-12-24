<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { textoDeLaDiferencia, type ResumenDeCierre } from '../composables/resumen-del-cierre';

/** El turno recién cerrado: lo contado queda a la vista, sin insinuar si cuadró a quien no puede ver el resultado. */
defineProps<{ cierre: ResumenDeCierre }>();
</script>

<template>
  <TarjetaBase class="space-y-3" role="status">
    <h2 class="flex items-center gap-2 font-semibold">
      <CircleCheck class="size-5 text-campo-700 dark:text-campo-300" aria-hidden="true" />
      Turno cerrado
    </h2>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
      <div v-for="detalle in cierre.detalles" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500 dark:text-tierra-300">{{ detalle.etiqueta }}</dt>
        <dd class="break-words tabular-nums">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      <template v-if="cierre.diferencia === null">
        Turno cerrado. El resultado lo revisa quien tiene ese permiso.
      </template>
      <template v-else>Diferencia: {{ textoDeLaDiferencia(cierre.diferencia) }}.</template>
    </p>
  </TarjetaBase>
</template>
