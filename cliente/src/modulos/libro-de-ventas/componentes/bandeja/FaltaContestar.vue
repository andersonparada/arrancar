<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { FilaConError } from '../../composables/bandeja/resultados-del-registro';

/** Las filas que pueden ser de una venta ya anotada sin factura: se contesta una por una. */
defineProps<{ titulos: ReadonlyMap<string, string>; filas: FilaConError[] }>();
const emit = defineEmits<{ contestar: [id: string] }>();
</script>

<template>
  <section aria-labelledby="falta-contestar" class="space-y-2">
    <h3 id="falta-contestar" class="font-medium text-trigo-800 dark:text-trigo-300">
      Falta contestar ({{ filas.length }})
    </h3>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Pueden ser la factura de algo que ya anotó sin factura. Siguen pendientes hasta que conteste.
    </p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Si muchas facturas del archivo preguntan por ventas ya anotadas, puede pedirle que espere un minuto. Lo elegido no
      se pierde.
    </p>
    <ul class="space-y-2">
      <li
        v-for="fila in filas"
        :key="fila.id"
        class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-trigo-300/20 p-3 text-sm"
      >
        <span class="min-w-0 font-medium wrap-break-word">{{ titulos.get(fila.id) }}</span>
        <BotonBase
          variante="secundario"
          pequeno
          :aria-label="`Contestar ${titulos.get(fila.id)}`"
          @click="emit('contestar', fila.id)"
        >
          Contestar
        </BotonBase>
      </li>
    </ul>
  </section>
</template>
