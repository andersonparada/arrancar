<script setup lang="ts">
import { useId } from 'vue';
import type { EdicionDeRechazo } from '../../composables/cobros/edicion-de-rechazo';

/** El turno del recibo sigue abierto: no se supone que el cheque ya salió, se pregunta (sin respuesta marcada). */
defineProps<{ responsable: string; error?: string }>();
const edicion = defineModel<EdicionDeRechazo>({ required: true });
const id = useId();
const opciones = [
  { valor: 'si', texto: 'Sí, ya salió' },
  { valor: 'no', texto: 'No, sigue en la caja' },
] as const;
</script>

<template>
  <fieldset class="space-y-2" :aria-describedby="error ? `${id}-error` : undefined">
    <legend class="text-sm font-medium">
      ¿Este cheque ya salió de la caja con un depósito o un traslado registrado?<span
        class="text-red-600"
        aria-hidden="true"
      >
        *</span
      >
    </legend>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">Responde por ese turno: {{ responsable }}.</p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Si ya registró el depósito o el traslado de este cheque, responda «Sí».
    </p>
    <label v-for="opcion in opciones" :key="opcion.valor" class="flex min-h-11 items-center gap-2 text-sm">
      <input
        v-model="edicion.yaSalioDeLaCaja"
        type="radio"
        :name="id"
        :value="opcion.valor"
        class="size-4 accent-campo-700"
      />
      {{ opcion.texto }}
    </label>
    <p v-if="error" :id="`${id}-error`" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
