<script setup lang="ts">
import { useId } from 'vue';
import type { ConstanciaDeEntrega } from '../../servicios/pagos.tipos';

/** Si la persona firmó o puso su huella: sin valor propuesto, para que lo diga quien tiene el papel a la vista. */
defineProps<{ etiqueta: string; ayuda?: string; error?: string }>();
const constancia = defineModel<ConstanciaDeEntrega | ''>({ required: true });
const nombre = useId();
const OPCIONES: { valor: ConstanciaDeEntrega; texto: string }[] = [
  { valor: 'firma', texto: 'Firmó' },
  { valor: 'huella', texto: 'Puso su huella' },
];
</script>

<template>
  <fieldset class="space-y-1" :aria-describedby="error ? `${nombre}-error` : undefined">
    <legend class="text-sm font-semibold">{{ etiqueta }}</legend>
    <div class="flex flex-wrap gap-x-6">
      <label v-for="opcion in OPCIONES" :key="opcion.valor" class="flex min-h-11 items-center gap-2 text-sm">
        <input v-model="constancia" type="radio" :name="nombre" :value="opcion.valor" class="size-4" />
        {{ opcion.texto }}
      </label>
    </div>
    <p v-if="ayuda" class="text-xs text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
    <p v-if="error" :id="`${nombre}-error`" class="text-sm text-red-600" role="alert">{{ error }}</p>
  </fieldset>
</template>
