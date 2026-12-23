<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import {
  costoPorFacturarDe,
  ETIQUETAS_DE_FACTURA,
  TONO_DE_FACTURA,
} from '../../composables/ajustes/factura-del-faltante';
import type { LineaDeAjuste } from '../../servicios/ajustes.api';

/** Los faltantes sobre los que se responde de una vez, con su estado y lo que cuesta lo que falta. */
defineProps<{ lineas: LineaDeAjuste[]; error?: string }>();
const elegidas = defineModel<string[]>({ required: true });
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-medium">Faltantes</legend>
    <label
      v-for="linea in lineas"
      :key="linea.id"
      class="flex min-h-11 cursor-pointer items-start gap-3 border-b border-tierra-100 py-2 last:border-0 dark:border-tierra-800"
    >
      <input v-model="elegidas" type="checkbox" :value="linea.id" class="mt-1 size-4 accent-campo-600" />
      <span class="min-w-0 flex-1 text-sm">
        <span class="font-medium">{{ linea.articuloNombre }}</span>
        — {{ formatearCantidadDeInventario(linea.cantidad.replace('-', ''), linea.unidadBaseNombre) }}
        <span v-if="costoPorFacturarDe(linea)" class="block text-xs text-tierra-500">
          {{ costoPorFacturarDe(linea) }}
        </span>
      </span>
      <InsigniaBase :tono="TONO_DE_FACTURA[linea.factura.estado]">
        {{ ETIQUETAS_DE_FACTURA[linea.factura.estado] }}
      </InsigniaBase>
    </label>
    <p v-if="error" role="alert" class="mt-1 text-sm text-red-700 dark:text-red-300">{{ error }}</p>
  </fieldset>
</template>
