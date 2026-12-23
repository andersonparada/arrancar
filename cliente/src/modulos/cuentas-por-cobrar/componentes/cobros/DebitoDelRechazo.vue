<script setup lang="ts">
import { useId } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { EdicionDeRechazo } from '../../composables/cobros/edicion-de-rechazo';

/** Cuando el cheque no entró por Bancos: si el banco lo debitó y de qué cuenta. */
defineProps<{
  cuentas: { valor: string | null; texto: string }[];
  avisoDeCuentas: string | null;
  errores: Record<string, string>;
  directo?: boolean;
}>();
const edicion = defineModel<EdicionDeRechazo>({ required: true });
const id = useId();
const opciones = [
  { valor: 'si', texto: 'Sí, lo debitó de una cuenta' },
  { valor: 'no', texto: 'No lo debitó' },
] as const;
</script>

<template>
  <fieldset class="space-y-2" :aria-describedby="errores.debito ? `${id}-error` : undefined">
    <legend class="text-sm font-medium">
      ¿El banco le debitó el cheque?<span class="text-red-600" aria-hidden="true"> *</span>
    </legend>
    <p v-if="directo" class="text-sm text-tierra-600 dark:text-tierra-300">
      Elija la cuenta solo si este cheque ya está en Bancos o en su saldo inicial.
    </p>
    <label v-for="opcion in opciones" :key="opcion.valor" class="flex min-h-11 items-center gap-2 text-sm">
      <input v-model="edicion.debito" type="radio" :name="id" :value="opcion.valor" class="size-4 accent-campo-700" />
      {{ opcion.texto }}
    </label>
    <p v-if="errores.debito" :id="`${id}-error`" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ errores.debito }}
    </p>
    <template v-if="edicion.debito === 'si'">
      <CampoSelector
        v-model="edicion.cuentaBancariaId"
        etiqueta="Cuenta donde lo debitó"
        :opciones="cuentas"
        requerido
        :error="errores.cuentaBancariaId"
      />
      <p v-if="avisoDeCuentas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ avisoDeCuentas }}</p>
    </template>
  </fieldset>
</template>
