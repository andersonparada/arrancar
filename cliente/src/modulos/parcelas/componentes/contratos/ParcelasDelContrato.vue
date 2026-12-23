<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { lotesCubiertos, textoDeQuienManda, type LoteCubierto } from '../../composables/contratos/lotes-cubiertos';
import type { MostrarSuperficie } from '../../composables/parcelas/detalles-de-parcela';
import type { DivisionCubierta, ParcelaDeContrato } from '../../servicios/contratos.api';

/**
 * Las parcelas que cubre el contrato, cada una con su enlace a la ficha y los m² si cubre solo una parte; debajo, las
 * divisiones que entran con ella y cuáles tienen hoy contrato propio.
 */
const props = defineProps<{
  parcelas: ParcelaDeContrato[];
  divisiones: DivisionCubierta[];
  mostrar: MostrarSuperficie;
  puedeVerParcelas: boolean;
}>();
const filas = computed(() => lotesCubiertos(props.parcelas, props.divisiones));

const loQueCubre = ({ escrita, superficieM2 }: LoteCubierto): string => {
  if (!escrita) return 'Incluido';
  return superficieM2 ? `Cubre ${props.mostrar(superficieM2)}` : 'Toda la parcela';
};
</script>

<template>
  <TarjetaBase>
    <h2 class="text-sm font-semibold">{{ divisiones.length ? 'Lotes que cubre' : 'Parcelas que cubre' }}</h2>
    <ul class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="fila in filas"
        :key="fila.parcelaId"
        class="flex flex-wrap justify-between gap-x-4 py-2 text-sm"
        :style="{ paddingInlineStart: `${Math.min(fila.nivel, 3)}rem` }"
      >
        <RouterLink
          v-if="puedeVerParcelas"
          :to="{ name: 'parcelas.parcelas.ficha', params: { parcelaId: fila.parcelaId } }"
          class="min-w-0 font-medium break-words text-campo-700 hover:underline dark:text-campo-300"
        >
          {{ fila.codigo }} · {{ fila.nombre }}
        </RouterLink>
        <span v-else class="min-w-0 font-medium break-words">{{ fila.codigo }} · {{ fila.nombre }}</span>
        <RouterLink
          v-if="fila.mandaOtro"
          :to="{ name: 'parcelas.contratos.ficha', params: { contratoId: fila.mandaOtro.contratoId } }"
          class="text-amber-800 underline dark:text-amber-300"
        >
          {{ textoDeQuienManda(fila.mandaOtro) }}
        </RouterLink>
        <span v-else class="text-tierra-600 dark:text-tierra-300">{{ loQueCubre(fila) }}</span>
      </li>
    </ul>
  </TarjetaBase>
</template>
