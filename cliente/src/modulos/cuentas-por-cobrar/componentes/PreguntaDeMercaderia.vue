<script setup lang="ts">
import { computed } from 'vue';
import { CAUSAS, resumenDeMercaderia, type RespuestaDeMercaderia } from '../composables/mercaderia-de-anulacion';
import type { Venta } from '../servicios/ventas.api';

/** «¿Volvió la mercadería?», por qué no, y qué pasará con el inventario. */
const props = defineProps<{ venta: Venta }>();
const respuesta = defineModel<RespuestaDeMercaderia>({ required: true });
const resumen = computed(() => resumenDeMercaderia(props.venta, respuesta.value));

const opcion =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 ring-1 ring-tierra-200 dark:ring-tierra-700';
</script>

<template>
  <div class="space-y-3">
    <fieldset class="space-y-2">
      <legend class="text-sm font-medium">¿Volvió la mercadería?</legend>
      <div class="grid grid-cols-2 gap-2">
        <label :class="opcion">
          <input v-model="respuesta.volvio" type="radio" name="volvio" :value="true" required class="size-4" />
          Sí, volvió
        </label>
        <label :class="opcion">
          <input v-model="respuesta.volvio" type="radio" name="volvio" :value="false" class="size-4" />
          No volvió
        </label>
      </div>
    </fieldset>
    <fieldset v-if="respuesta.volvio === false" class="space-y-2">
      <legend class="text-sm font-medium">¿Por qué?</legend>
      <label v-for="causa in CAUSAS" :key="causa.valor" :class="opcion" class="py-2 text-sm">
        <input v-model="respuesta.causa" type="radio" name="causa" :value="causa.valor" required class="size-4" />
        {{ causa.texto }}
      </label>
    </fieldset>
    <p v-if="resumen" role="status" class="text-sm text-tierra-700 dark:text-tierra-200">{{ resumen }}</p>
  </div>
</template>
