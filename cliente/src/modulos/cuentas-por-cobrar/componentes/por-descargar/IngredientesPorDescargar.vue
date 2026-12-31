<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { ingredienteQueFalta, textoDelIngrediente } from '../../composables/por-descargar/logica-por-descargar';
import type { CambioDeIngrediente, IngredientePorDescargar } from '../../servicios/por-descargar.api';
import VentanaDeOtroIngrediente from './VentanaDeOtroIngrediente.vue';

/** Lo que lleva lo hecho al momento, lo que falta de ello y, si la receta lo permite, «Usar otro ingrediente». */
const props = defineProps<{
  ingredientes: IngredientePorDescargar[];
  bodega?: string | undefined;
  /** Mientras se guarda un cambio no se pide otro. */
  cambiando?: boolean;
}>();
const emit = defineEmits<{ cambiar: [cambio: CambioDeIngrediente] }>();
const eligiendo = ref<IngredientePorDescargar | null>(null);
// Primero lo que falta: es lo que se viene a resolver.
const ordenados = computed(() =>
  [...props.ingredientes].sort((a, b) => Number(ingredienteQueFalta(b)) - Number(ingredienteQueFalta(a))),
);

function elegir(articuloId: string): void {
  if (!eligiendo.value) return;
  const { renglonId, articuloId: de } = eligiendo.value;
  eligiendo.value = null;
  emit('cambiar', { renglonId, de, a: articuloId });
}
</script>

<template>
  <div class="text-sm">
    <p class="font-medium">Lleva{{ bodega ? ` (de ${bodega})` : '' }}</p>
    <ul class="list-disc pl-5">
      <li
        v-for="ingrediente in ordenados"
        :key="`${ingrediente.renglonId}:${ingrediente.articuloId}`"
        class="break-words"
        :class="ingredienteQueFalta(ingrediente) ? 'font-medium text-amber-800 dark:text-amber-300' : ''"
      >
        {{ textoDelIngrediente(ingrediente) }}
        <!-- En su propio renglón: a 390 px junto al texto lo parte. -->
        <div v-if="ingrediente.alternativas.length > 0" v-permiso="'cuentas-por-cobrar.ventas.descargar-pendientes'">
          <BotonBase
            variante="fantasma"
            class="-ml-4 min-h-11 underline"
            :deshabilitado="cambiando"
            :aria-label="`Usar otro ingrediente en lugar de ${ingrediente.nombre}`"
            @click="eligiendo = ingrediente"
          >
            Usar otro ingrediente
          </BotonBase>
        </div>
      </li>
    </ul>
    <VentanaDeOtroIngrediente :ingrediente="eligiendo" @elegir="elegir" @cerrar="eligiendo = null" />
  </div>
</template>
