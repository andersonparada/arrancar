<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { SeHace } from '../../servicios/recetas.api';
import { SE_HACE } from '../../textos';

defineProps<{ publicada: boolean }>();
const seHace = defineModel<SeHace>({ required: true });
const sesion = usarSesion();
const formas = computed(() =>
  (Object.keys(SE_HACE) as SeHace[]).filter(
    (forma) => forma === 'por_lote' || forma === seHace.value || sesion.moduloActivo('cuentas-por-cobrar'),
  ),
);
</script>

<template>
  <fieldset class="space-y-3" :disabled="publicada">
    <legend class="mb-2 font-semibold">¿Cuándo lo hace?</legend>
    <label
      v-for="forma in formas"
      :key="forma"
      class="flex cursor-pointer gap-3 rounded-xl p-3 ring-1 ring-tierra-200 has-checked:ring-2 has-checked:ring-campo-600 dark:ring-tierra-700"
    >
      <input v-model="seHace" type="radio" name="se-hace" :value="forma" class="mt-1 accent-campo-700" />
      <span class="flex flex-col">
        <span class="text-sm font-medium">{{ SE_HACE[forma].pregunta }}</span>
        <span class="text-xs text-tierra-600 dark:text-tierra-300">{{ SE_HACE[forma].ayuda }}</span>
      </span>
    </label>
    <p v-if="publicada" class="text-sm">
      Ya está en uso: para cambiarlo, use «Cambiar la forma de hacerlo» en su ficha.
    </p>
  </fieldset>
</template>
