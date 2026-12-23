<script setup lang="ts">
import { computed } from 'vue';
import { faltaPrecio, ordenarPrecios } from '../../composables/labores/detalles-de-labor';
import type { FormaDeLabor } from '../../servicios/labores.tipos';
import ListaDePreciosDeLaForma from './ListaDePreciosDeLaForma.vue';

/** Lo que vale hoy una forma de pago y lo que ya está cargado para después. */
const props = defineProps<{ forma: FormaDeLabor }>();
const vigentes = computed(() => ordenarPrecios(props.forma.preciosVigentes));
const proximos = computed(() => ordenarPrecios(props.forma.preciosProximos));
</script>

<template>
  <div class="text-sm">
    <p v-if="forma.usaJornalDeLaPersona">Paga el jornal de cada persona.</p>
    <p v-else-if="faltaPrecio(forma)" class="font-medium text-red-700 dark:text-red-400">Sin precio</p>
    <template v-else>
      <ListaDePreciosDeLaForma :precios="vigentes" />
      <div v-if="proximos.length" class="mt-2 border-t border-tierra-100 pt-2 dark:border-tierra-700">
        <p class="text-xs font-semibold text-tierra-500 uppercase">Después</p>
        <ListaDePreciosDeLaForma :precios="proximos" />
      </div>
    </template>
    <p v-if="forma.medida" class="mt-1 text-tierra-600 dark:text-tierra-300">Tarea: {{ forma.medida }}</p>
    <p v-if="forma.seSumaAlDia" class="mt-1 text-tierra-600 dark:text-tierra-300">Se paga además del día.</p>
  </div>
</template>
