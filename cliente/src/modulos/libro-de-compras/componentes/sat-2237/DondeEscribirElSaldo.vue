<script setup lang="ts">
import { computed } from 'vue';
import { mesesDelSaldo } from '../../composables/sat-2237/meses-del-saldo';

/** Los enlaces a los períodos donde se resuelve el saldo por confirmar: esta pantalla no tiene dónde escribirlo. */
const props = defineProps<{ periodo: string }>();
const meses = computed(() => mesesDelSaldo(props.periodo, new Date()));
</script>

<template>
  <ul v-permiso="'libro-de-compras.periodos.ver'" class="mb-3 flex flex-col gap-1 text-sm sm:flex-row sm:gap-4">
    <li v-for="mes in meses" :key="mes.periodo">
      <RouterLink
        class="font-medium text-campo-700 underline dark:text-campo-300"
        :to="{ name: 'libro-de-compras.periodos.detalle', params: { periodo: mes.periodo } }"
      >
        {{ mes.texto }}
      </RouterLink>
    </li>
  </ul>
</template>
