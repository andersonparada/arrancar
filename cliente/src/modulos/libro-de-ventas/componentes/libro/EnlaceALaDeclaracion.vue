<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { CIFRAS_DE_LA_DECLARACION as textos } from '../../textos-del-libro';

/**
 * Lleva a «Datos para el SAT-2237» de Libro de compras, que junta las ventas de este libro con las compras. Solo se
 * ofrece si ese módulo está activo (la ruta existe) y el usuario puede verla.
 */
const router = useRouter();
const hayRuta = computed(() => router.hasRoute('libro-de-compras.libro.sat-2237'));
</script>

<template>
  <RouterLink
    v-if="hayRuta"
    v-permiso="'libro-de-compras.libro.ver'"
    :to="{ name: 'libro-de-compras.libro.sat-2237' }"
    class="text-sm font-medium underline underline-offset-2 hover:text-campo-700 dark:hover:text-campo-300"
  >
    {{ textos.enlace }}
  </RouterLink>
</template>
