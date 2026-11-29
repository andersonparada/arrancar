<script setup lang="ts">
import {
  TEXTOS_DE_BASE_DEL_COSTO,
  type EdicionDeCostoAdicional,
} from '../../composables/costos-adicionales/edicion-de-costo-adicional';

/** Cómo se divide el monto entre las entradas elegidas. */
const base = defineModel<EdicionDeCostoAdicional['base']>({ required: true });
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">Cómo se reparte</legend>
    <div class="grid gap-2 sm:grid-cols-2">
      <label
        v-for="(texto, clave) in TEXTOS_DE_BASE_DEL_COSTO"
        :key="clave"
        class="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg p-3 ring-1 ring-tierra-200 has-[:checked]:bg-campo-50 has-[:checked]:ring-campo-500 dark:ring-tierra-700 dark:has-[:checked]:bg-campo-900/40"
      >
        <input v-model="base" type="radio" name="base-del-costo" :value="clave" class="mt-1 size-4 text-campo-700" />
        <span>
          <span class="block font-medium">{{ texto.titulo }}</span>
          <span class="block text-sm text-tierra-600 dark:text-tierra-300">{{ texto.ayuda }}</span>
        </span>
      </label>
    </div>
  </fieldset>
</template>
