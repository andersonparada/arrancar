<script setup lang="ts">
import { AlertTriangle, Info } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { haySinProbar, type AvisoDeImpresion } from '../../composables/impresion-de-cheques/avisos-de-impresion';

/**
 * Lo que no bloquea pero conviene leer antes de gastar papel: primero que el formato no esté probado (con el camino a
 * probarlo), luego las novedades de la base de soporte y los demás avisos. Solo texto: nunca se interpreta como HTML.
 */
defineProps<{ avisos: AvisoDeImpresion[] }>();
</script>

<template>
  <ul v-if="avisos.length" class="space-y-2 print:hidden" aria-label="Avisos antes de imprimir">
    <li
      v-for="aviso in avisos"
      :key="aviso.texto"
      class="flex items-start gap-2 rounded-lg p-3 text-sm"
      :class="
        aviso.tipo === 'sin-probar'
          ? 'bg-trigo-300/30 text-tierra-900 dark:bg-trigo-500/10 dark:text-trigo-300'
          : 'bg-tierra-100 text-tierra-800 dark:bg-tierra-800 dark:text-tierra-100'
      "
      :role="aviso.tipo === 'sin-probar' ? 'alert' : 'status'"
    >
      <AlertTriangle v-if="aviso.tipo === 'sin-probar'" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <Info v-else class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{{ aviso.texto }}</span>
    </li>
    <li v-if="haySinProbar(avisos)" class="text-sm">
      <RouterLink
        v-permiso="'bancos.chequeras.ver'"
        :to="{ name: 'bancos.chequeras' }"
        class="font-medium text-campo-700 hover:underline dark:text-campo-400"
      >
        Ir a las chequeras para hacer la prueba (Formato de impresión)
      </RouterLink>
    </li>
  </ul>
</template>
