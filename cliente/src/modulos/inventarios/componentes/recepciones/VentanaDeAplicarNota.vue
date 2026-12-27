<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { COBERTURAS, type CoberturaDeNota } from '../../composables/recepciones/textos-de-resto';
import type { VentanaDeNota } from '../../composables/recepciones/usar-aplicar-nota';

/** «¿Qué cubre la nota?»: solo las respuestas que valen para esta nota; elegir una abre lo que sigue. */
defineProps<{ ventana: VentanaDeNota }>();
const emit = defineEmits<{ cerrar: []; elegir: [cobertura: CoberturaDeNota] }>();
</script>

<template>
  <VentanaModal :abierta="ventana.abierta" :titulo="`Aplicar la nota · ${ventana.titulo}`" @cerrar="emit('cerrar')">
    <p class="mb-3 font-medium">¿Qué cubre la nota?</p>
    <p v-if="!ventana.coberturas.length" class="text-sm">No tiene permiso para aplicar esta nota.</p>
    <ul class="space-y-2">
      <li v-for="cobertura in ventana.coberturas" :key="cobertura">
        <button
          type="button"
          class="min-h-11 w-full rounded-lg p-3 text-left ring-1 ring-tierra-200 hover:bg-campo-50 dark:ring-tierra-700 dark:hover:bg-campo-900/40"
          @click="emit('elegir', cobertura)"
        >
          <span class="block font-medium">
            {{ COBERTURAS[cobertura].etiqueta }}
            <template v-if="cobertura === 'nunca_llego' && ventana.porNoLlegar">
              ({{ formatearMonto(ventana.porNoLlegar) }})
            </template>
          </span>
          <span class="block text-sm text-tierra-600 dark:text-tierra-300">{{ COBERTURAS[cobertura].ayuda }}</span>
        </button>
      </li>
    </ul>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
    </template>
  </VentanaModal>
</template>
