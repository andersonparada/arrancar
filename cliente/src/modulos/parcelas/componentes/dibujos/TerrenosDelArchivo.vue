<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { TerrenoDelArchivo } from '../../composables/dibujos/figura-leida';

/** Cuál de los terrenos del archivo es esta parcela, y lo que tienen de malo los que no sirven. */
const props = defineProps<{ terrenos: TerrenoDelArchivo[]; elegido: number | null }>();
const emit = defineEmits<{ elegir: [indice: number | null] }>();

const buenos = computed(() => props.terrenos.filter(({ figura }) => figura.geometria));
const malos = computed(() => props.terrenos.filter(({ figura }) => !figura.geometria));
const opciones = computed(() => buenos.value.map(({ indice, nombre }) => ({ valor: indice, texto: nombre })));
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-if="terrenos.length > 1 && buenos.length"
      :model-value="elegido"
      :etiqueta="`¿Cuál es esta parcela? (${buenos.length} terrenos en el archivo)`"
      :opciones="opciones"
      texto-vacio="Elija un terreno"
      requerido
      @update:model-value="emit('elegir', $event ?? null)"
    />
    <div v-if="malos.length" role="alert" class="space-y-1 text-sm text-red-700 dark:text-red-300">
      <p v-for="{ indice, nombre, figura } in malos" :key="indice">
        <strong>{{ nombre }}:</strong> {{ figura.problema }}
      </p>
    </div>
  </div>
</template>
