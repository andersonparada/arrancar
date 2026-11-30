<script setup lang="ts">
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { MostrarSuperficie } from '../../composables/parcelas/detalles-de-parcela';
import type { ParcelaDeContrato } from '../../servicios/contratos.api';

/** Las parcelas que cubre el contrato, cada una con su enlace a la ficha y los m² si cubre solo una parte. */
defineProps<{ parcelas: ParcelaDeContrato[]; mostrar: MostrarSuperficie; puedeVerParcelas: boolean }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="text-sm font-semibold">Parcelas que cubre</h2>
    <ul class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="parcela in parcelas"
        :key="parcela.parcelaId"
        class="flex flex-wrap justify-between gap-x-4 py-2 text-sm"
      >
        <RouterLink
          v-if="puedeVerParcelas"
          :to="{ name: 'parcelas.parcelas.ficha', params: { parcelaId: parcela.parcelaId } }"
          class="font-medium text-campo-700 hover:underline dark:text-campo-300"
        >
          {{ parcela.codigo }} · {{ parcela.nombre }}
        </RouterLink>
        <span v-else class="font-medium">{{ parcela.codigo }} · {{ parcela.nombre }}</span>
        <span class="text-tierra-600 dark:text-tierra-300">
          {{ parcela.superficieM2 ? `Cubre ${mostrar(parcela.superficieM2)}` : 'Toda la parcela' }}
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
