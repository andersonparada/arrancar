<script setup lang="ts">
import { computed } from 'vue';
import type { Capa } from '../../composables/formatos-de-cheque/capas-del-formato';
import {
  CLASES_DE_CAPA,
  CLASES_DE_FUERA_DEL_PAPEL,
  NOMBRE_DE_CAPA,
} from '../../composables/formatos-de-cheque/textos-del-editor';

/**
 * Qué significa cada marco del editor, en texto y con su muestra. Solo se explican las capas que se pueden ver al editar
 * la de `capa` (la base solo se ve a sí misma; la cuenta, la base y lo suyo).
 */
const props = defineProps<{ capa: Capa }>();
const VISIBLES: Record<Capa, Capa[]> = {
  base: ['base'],
  cuenta: ['base', 'cuenta'],
  chequera: ['base', 'cuenta', 'chequera'],
};
const capas = computed(() => VISIBLES[props.capa]);
</script>

<template>
  <ul
    class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tierra-700 dark:text-tierra-200"
    aria-label="Leyenda del papel"
  >
    <li v-for="una in capas" :key="una" class="flex items-center gap-1.5">
      <span class="inline-block h-3 w-5 rounded-sm" :class="CLASES_DE_CAPA[una]" aria-hidden="true" />
      {{ NOMBRE_DE_CAPA[una] }}
    </li>
    <li v-if="capa !== 'base'" class="flex items-center gap-1.5">
      <span class="inline-block h-3 w-5 rounded-sm border-[0.4mm] border-dashed border-tierra-500" aria-hidden="true" />
      Punteado: así estaba antes de moverlo
    </li>
    <li class="flex items-center gap-1.5">
      <span class="inline-block h-3 w-5 rounded-sm" :class="CLASES_DE_FUERA_DEL_PAPEL" aria-hidden="true" />
      Rojo: se sale del papel
    </li>
  </ul>
</template>
