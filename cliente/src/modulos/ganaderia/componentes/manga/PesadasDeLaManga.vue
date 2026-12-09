<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { PesadaCapturada } from '../../composables/pesos/captura-de-manga';

/** Lo que ya se pesó en la manga, lo más reciente arriba, con «Deshacer» para un peso anotado por error. */
defineProps<{
  pesadas: PesadaCapturada[];
  mostrar: (kilos: number) => string;
  promedioKg: number | null;
}>();
const emit = defineEmits<{ deshacer: [pesada: PesadaCapturada] }>();
</script>

<template>
  <TarjetaBase>
    <div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="font-semibold">Pesados en esta manga: {{ pesadas.length }}</h2>
      <p v-if="promedioKg !== null" class="text-sm text-tierra-600 dark:text-tierra-300">
        Promedio: <strong class="text-tierra-900 dark:text-white">{{ mostrar(promedioKg) }}</strong>
      </p>
    </div>
    <p v-if="!pesadas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Aquí irá cada animal que pese, para que vea que quedó guardado.
    </p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700" aria-live="polite">
      <li v-for="pesada in pesadas" :key="pesada.pesajeId" class="flex items-center justify-between gap-2 py-2">
        <span class="min-w-0 truncate font-medium">{{ pesada.rotulo }}</span>
        <span class="flex shrink-0 items-center gap-1">
          <span>{{ mostrar(pesada.pesoKg) }}</span>
          <BotonBase
            v-permiso="'ganaderia.pesajes.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Undo2"
            :aria-label="`Deshacer el pesaje de ${pesada.rotulo}`"
            @click="emit('deshacer', pesada)"
          >
            Deshacer
          </BotonBase>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
