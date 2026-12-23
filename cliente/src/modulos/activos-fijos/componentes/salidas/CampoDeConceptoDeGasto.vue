<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { opcionesDeConceptos, SIN_CONCEPTOS } from '../../composables/salidas/textos-de-salidas';
import type { ConceptoOfrecido } from '../../servicios/bandeja.api';

/** A qué gasto va el costo. Sin conceptos para ofrecer, dice cómo conseguir uno. */
const props = defineProps<{
  conceptos: readonly ConceptoOfrecido[];
  error?: string;
  requerido?: boolean;
  ayuda?: string;
}>();
const modelo = defineModel<string | null>({ required: true });
const opciones = computed(() => opcionesDeConceptos(props.conceptos));
</script>

<template>
  <CampoSelector
    v-if="conceptos.length"
    v-model="modelo"
    :etiqueta="requerido ? 'Concepto de gasto' : 'Concepto de gasto (opcional)'"
    :opciones="opciones"
    :requerido="requerido"
    :error="error"
    :ayuda="ayuda"
    texto-vacio="Elija a qué gasto va"
  />
  <div v-else class="rounded-lg bg-trigo-300/40 p-3 text-sm dark:bg-trigo-500/20" role="alert">
    <p>{{ SIN_CONCEPTOS }}</p>
    <RouterLink
      v-permiso="'libro-de-compras.conceptos-de-gasto.ver'"
      :to="{ name: 'libro-de-compras.conceptos-de-gasto' }"
      class="mt-1 inline-block font-medium text-campo-800 underline dark:text-campo-300"
    >
      Ir a Conceptos de gasto
    </RouterLink>
  </div>
</template>
