<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { CantidadRara } from '../../composables/dia/cantidades-raras';
import type { DestinoEnLasLabores } from '../../composables/dia/usar-avisos-de-captura';

/**
 * Lo que se advierte antes de guardar, al final del día y sin quedarse fijo: fijo tapaba lo que se estaba tocando. La
 * barra dice que está aquí y trae hasta él.
 */
defineProps<{
  /** Cantidades en blanco: se puede guardar, pero se dice antes. */
  faltantes?: string | null;
  /** Una cantidad fuera de lo normal: se pregunta una vez. */
  rara?: CantidadRara | null;
  /** Lo que el servidor no aceptó, diciendo de quién es. */
  rechazos?: string[];
}>();
defineEmits<{ ir: [destino: DestinoEnLasLabores]; confirmar: [llave: string] }>();
</script>

<template>
  <div v-if="faltantes || rara || rechazos?.length" data-avisos-del-dia tabindex="-1" class="space-y-2 rounded-xl">
    <ul v-if="rechazos?.length" class="text-sm text-red-700 dark:text-red-400" role="alert">
      <li v-for="rechazo in rechazos" :key="rechazo">No se guardó. {{ rechazo }}</li>
    </ul>
    <div v-if="rara" class="space-y-2 rounded-lg bg-trigo-300/40 p-2 text-sm dark:bg-trigo-500/20" role="alert">
      <p>{{ rara.texto }}</p>
      <div class="flex flex-wrap gap-2">
        <BotonBase variante="secundario" pequeno @click="$emit('confirmar', rara.llave)">Sí, está bien</BotonBase>
        <BotonBase variante="secundario" pequeno @click="$emit('ir', rara)">Corregir</BotonBase>
      </div>
    </div>
    <p v-if="faltantes" class="text-sm text-tierra-700 dark:text-tierra-200">{{ faltantes }}</p>
  </div>
</template>
