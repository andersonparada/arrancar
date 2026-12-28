<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { MOTIVO_DE_PEDIDO, MOTIVOS_DE_CONTROL } from '../../composables/reglas-del-mostrador';
import type { MotivoDeControl } from '../../servicios/ventas.api';

/** El motivo de control, que solo aparece cuando el servidor lo exige a esta empresa. */
const props = defineProps<{ esPedido: boolean }>();
const motivo = defineModel<MotivoDeControl | null>('motivo', { required: true });
const texto = defineModel<string>('texto', { required: true });
const opciones = computed(() =>
  [...(props.esPedido ? [MOTIVO_DE_PEDIDO] : []), ...MOTIVOS_DE_CONTROL].map(({ valor, texto: nombre }) => ({
    valor: valor as MotivoDeControl,
    texto: nombre,
  })),
);
</script>

<template>
  <div class="space-y-3">
    <fieldset class="space-y-1.5">
      <legend class="mb-1.5 text-sm font-medium text-tierra-700 dark:text-tierra-200">
        Motivo de control<span class="text-red-600" aria-hidden="true"> *</span>
      </legend>
      <div role="radiogroup" aria-label="Motivo de control" aria-required="true" class="grid gap-2">
        <button
          v-for="opcion in opciones"
          :key="opcion.valor"
          type="button"
          role="radio"
          :aria-checked="motivo === opcion.valor"
          class="min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-medium focus:outline-none focus:ring-2 focus:ring-campo-500"
          :class="
            motivo === opcion.valor
              ? 'border-campo-600 bg-campo-50 dark:bg-tierra-800'
              : 'border-tierra-200 dark:border-tierra-700'
          "
          @click="motivo = opcion.valor"
        >
          {{ opcion.texto }}
        </button>
      </div>
    </fieldset>
    <CampoTexto
      v-if="motivo === 'otro'"
      v-model="texto"
      etiqueta="Detalle del motivo"
      :longitud-maxima="200"
      requerido
    />
  </div>
</template>
