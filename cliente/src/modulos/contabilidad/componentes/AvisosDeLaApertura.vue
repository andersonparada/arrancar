<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { AYUDA_DE_LA_APERTURA, type AvisoDeApertura } from '../composables/aperturas-del-inicio';
import { rutaDeLaPartidaDeApertura } from '../composables/partida-desde-la-direccion';

/**
 * Lo que hay que saber antes de armar. Con `fechaDeLaPartida` (contabilidad iniciada y permiso de escribir partidas) se
 * ofrece escribir la partida de apertura; la cuenta de capital la elige el contador.
 */
defineProps<{ avisos: AvisoDeApertura[]; fechaDeLaPartida: string | null }>();
</script>

<template>
  <ul v-if="avisos.length" class="mt-3 space-y-2" aria-label="Avisos de la apertura">
    <li
      v-for="aviso in avisos"
      :key="aviso.texto"
      class="flex items-start gap-2 rounded-lg p-3 text-sm"
      :class="
        aviso.tono === 'alerta'
          ? 'bg-trigo-300/30 text-tierra-900 dark:bg-trigo-500/15 dark:text-trigo-300'
          : 'bg-tierra-100 text-tierra-800 dark:bg-tierra-800 dark:text-tierra-200'
      "
    >
      <TriangleAlert v-if="aviso.tono === 'alerta'" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>
        <p>{{ aviso.texto }}</p>
        <template v-if="aviso.escribirApertura && fechaDeLaPartida">
          <RouterLink
            :to="rutaDeLaPartidaDeApertura(fechaDeLaPartida)"
            class="mt-2 inline-block rounded-lg bg-campo-700 px-4 py-2 font-medium text-white hover:bg-campo-800"
          >
            Escribir la partida de apertura
          </RouterLink>
          <p class="mt-1 text-xs">{{ AYUDA_DE_LA_APERTURA }}</p>
        </template>
      </div>
    </li>
  </ul>
</template>
