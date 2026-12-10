<script setup lang="ts">
import { computed } from 'vue';
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { retiroMasLargo, type AplicadaCapturada } from '../../composables/sanidad/aplicaciones-de-la-manga';

/** Lo aplicado en la manga, lo más reciente arriba, con el retiro más largo y «Deshacer» para lo anotado por error. */
const props = defineProps<{ aplicadas: AplicadaCapturada[] }>();
const emit = defineEmits<{ deshacer: [aplicada: AplicadaCapturada] }>();
const carne = computed(() => retiroMasLargo(props.aplicadas, 'carne'));
const leche = computed(() => retiroMasLargo(props.aplicadas, 'leche'));
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-1 font-semibold">Aplicados en esta manga: {{ aplicadas.length }}</h2>
    <p v-if="carne || leche" class="mb-2 text-sm text-trigo-800 dark:text-trigo-300">
      <template v-if="carne">Retiro de carne hasta el {{ formatearFecha(carne) }}. </template>
      <template v-if="leche">Retiro de leche hasta el {{ formatearFecha(leche) }}.</template>
    </p>
    <p v-if="!aplicadas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Aquí irá cada animal al que aplique, para que vea que quedó guardado.
    </p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700" aria-live="polite">
      <li
        v-for="aplicada in aplicadas"
        :key="aplicada.aplicacionId"
        class="flex items-center justify-between gap-2 py-2"
      >
        <span class="min-w-0 truncate font-medium">{{ aplicada.rotulo }}</span>
        <span class="flex shrink-0 items-center gap-1">
          <span class="text-sm text-tierra-600 dark:text-tierra-300">{{ aplicada.productoNombre }}</span>
          <BotonBase
            v-if="!aplicada.conDescarga"
            v-permiso="'ganaderia.sanidad.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Undo2"
            :aria-label="`Deshacer la aplicación a ${aplicada.rotulo}`"
            @click="emit('deshacer', aplicada)"
          >
            Deshacer
          </BotonBase>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
