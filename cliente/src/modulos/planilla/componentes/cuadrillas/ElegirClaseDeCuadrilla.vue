<script setup lang="ts">
import type { ClaseDeCuadrilla } from '../../servicios/cuadrillas.api';

/** Lo primero que se elige: de ello depende qué se pregunta. Al editar no se cambia. */
defineProps<{ deshabilitado: boolean; error?: string }>();
const clase = defineModel<ClaseDeCuadrilla | null>({ required: true });

const opciones = [
  {
    valor: 'propia' as const,
    titulo: 'Personas de la empresa',
    texto: 'La empresa les paga por planilla a cada quien.',
  },
  {
    valor: 'contratista' as const,
    titulo: 'De un contratista',
    texto: 'Un tercero trae a su gente y le cobra a la empresa.',
  },
];
</script>

<template>
  <fieldset :disabled="deshabilitado">
    <legend class="mb-2 text-base font-semibold">¿De quién es la cuadrilla?</legend>
    <div class="grid gap-3 sm:grid-cols-2">
      <label
        v-for="opcion in opciones"
        :key="opcion.valor"
        class="flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 has-disabled:cursor-not-allowed"
        :class="
          clase === opcion.valor
            ? 'bg-campo-50 ring-2 ring-campo-600 dark:bg-campo-900/40'
            : 'ring-tierra-200 dark:ring-tierra-700'
        "
      >
        <input v-model="clase" type="radio" name="clase-de-cuadrilla" class="mt-1" :value="opcion.valor" />
        <span>
          <span class="block text-sm font-medium">{{ opcion.titulo }}</span>
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ opcion.texto }}</span>
        </span>
      </label>
    </div>
    <p v-if="error" class="mt-1 text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
