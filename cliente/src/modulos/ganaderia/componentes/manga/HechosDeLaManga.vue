<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { HechoDeLaManga } from '../../composables/reproduccion/usar-hechos-de-la-manga';

/**
 * Lo registrado en la manga, lo más reciente arriba. Servicios y palpaciones se pueden deshacer aquí; un destete o un
 * arete se corrige en la ficha del animal.
 */
defineProps<{ titulo: string; hechos: HechoDeLaManga[]; sinDeshacer: string }>();
const emit = defineEmits<{ deshacer: [hecho: HechoDeLaManga] }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">{{ titulo }}: {{ hechos.length }}</h2>
    <p v-if="!hechos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Aquí irá cada animal que registre, para que vea que quedó guardado.
    </p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700" aria-live="polite">
      <li v-for="hecho in hechos" :key="hecho.id" class="flex items-center justify-between gap-2 py-2">
        <span class="min-w-0 truncate font-medium">{{ hecho.rotulo }}</span>
        <span class="flex shrink-0 items-center gap-1">
          <span class="text-sm">{{ hecho.resumen }}</span>
          <BotonBase
            v-if="hecho.deshacer"
            v-permiso="'ganaderia.reproduccion.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Undo2"
            :aria-label="`Deshacer el registro de ${hecho.rotulo}`"
            @click="emit('deshacer', hecho)"
          >
            Deshacer
          </BotonBase>
        </span>
      </li>
    </ul>
    <p v-if="hechos.length && sinDeshacer" class="mt-2 text-xs text-tierra-500">{{ sinDeshacer }}</p>
  </TarjetaBase>
</template>
