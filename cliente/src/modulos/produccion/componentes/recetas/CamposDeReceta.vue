<script setup lang="ts">
import { computed } from 'vue';
import { PASOS_DE_RECETA } from '../../composables/recetas/falta-en-la-receta';
import { conRinde, type EdicionDeReceta } from '../../composables/recetas/edicion-de-receta';
import type { CatalogosDeReceta } from '../../composables/recetas/usar-catalogos-de-receta';
import PasoCuando from './PasoCuando.vue';
import PasoQueHace from './PasoQueHace.vue';
import QueSaleDeLaReceta from './QueSaleDeLaReceta.vue';
import PasoDeQueSale from './varios/PasoDeQueSale.vue';
import PasoQueSale from './varios/PasoQueSale.vue';
import PasoQueLleva from './PasoQueLleva.vue';
import PasoRevisar from './PasoRevisar.vue';

/** Los campos de la receta, en cuatro pasos. */
defineProps<{ paso: number; catalogos: CatalogosDeReceta; publicada: boolean; errorDeNombre?: string }>();
const emit = defineEmits<{ ir: [paso: number] }>();
const edicion = defineModel<EdicionDeReceta>({ required: true });
const pasos = computed(() => PASOS_DE_RECETA[edicion.value.rinde]);
const deVarios = computed(() => edicion.value.rinde === 'varios');
</script>

<template>
  <div class="space-y-4">
    <nav aria-label="Pasos de la receta">
      <ol class="grid grid-cols-4 gap-1">
        <li v-for="(nombre, posicion) in pasos" :key="nombre">
          <button
            type="button"
            class="w-full border-b-4 pb-1 text-xs font-medium sm:text-sm"
            :class="
              posicion === paso
                ? 'border-campo-600'
                : 'border-tierra-200 text-tierra-600 dark:border-tierra-700 dark:text-tierra-300'
            "
            :aria-current="posicion === paso ? 'step' : undefined"
            @click="emit('ir', posicion)"
          >
            {{ posicion + 1 }}. {{ nombre }}
          </button>
        </li>
      </ol>
    </nav>
    <template v-if="paso === 0">
      <QueSaleDeLaReceta
        :model-value="edicion.rinde"
        :publicada="publicada"
        @update:model-value="edicion = conRinde(edicion, $event!)"
      />
      <PasoDeQueSale v-if="deVarios" v-model="edicion" :catalogos="catalogos" :error="errorDeNombre" />
      <PasoQueHace v-else v-model="edicion" :catalogos="catalogos" :publicada="publicada" :error="errorDeNombre" />
    </template>
    <PasoQueSale v-else-if="paso === 1 && deVarios" v-model="edicion" :catalogos="catalogos" />
    <PasoCuando v-else-if="paso === 1" v-model="edicion.seHace" :publicada="publicada" />
    <PasoQueLleva v-else-if="paso === 2" v-model="edicion" :catalogos="catalogos" />
    <PasoRevisar v-else :edicion="edicion" :catalogos="catalogos" />
  </div>
</template>
