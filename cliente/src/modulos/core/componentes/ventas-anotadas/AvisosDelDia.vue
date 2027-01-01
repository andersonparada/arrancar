<script setup lang="ts">
import { computed } from 'vue';
import type { VentasDelDia } from '../../composables/usar-ventas-del-dia';
import { formatearFecha } from '../../utilidades/formato';
import { avisoDeOtrasCajas } from '../../utilidades/ventas-anotadas';
import {
  AVISO_DE_OTRO_DIA,
  avisoDelMes,
  avisosDeLasQueNoVan,
  textoDelDiaPropuesto,
} from '../../utilidades/ventas-del-dia';

/** Lo que hay que saber del día elegido: otro día que la factura, el mes del impuesto y las que no entran. */
const props = defineProps<{ delDia: VentasDelDia }>();
const { dia, dias, factura, deTodos, otros, propuesto } = props.delDia;
const cubiertos = computed(() => (dias.value.length ? dias.value : [dia.value]));
const otroDia = computed(() => cubiertos.value.some((uno) => uno !== factura.value.fecha));
const mes = computed(() => avisoDelMes(cubiertos.value, factura.value.fecha));
const noVan = computed(() => (deTodos.value ? avisosDeLasQueNoVan(deTodos.value) : []));
/** De los días sumados, los que tienen ventas en cajas que no se ven (del primero avisa la pregunta). */
const deOtrasCajas = computed(() =>
  Object.values(otros.value)
    .filter((uno) => uno.deOtraCaja > 0)
    .map((uno) => `Del ${formatearFecha(uno.dia)}: ${avisoDeOtrasCajas(uno.cuantas)}`),
);
const porQueEseDia = computed(() =>
  propuesto.value === dia.value ? textoDelDiaPropuesto(factura.value.fecha, dia.value) : null,
);
</script>

<template>
  <div class="space-y-1 text-sm">
    <p v-if="porQueEseDia" role="note">{{ porQueEseDia }}</p>
    <p v-if="otroDia" role="note" class="text-trigo-800 dark:text-trigo-300">{{ AVISO_DE_OTRO_DIA }}</p>
    <p v-for="aviso in deOtrasCajas" :key="aviso" role="alert" class="font-medium text-trigo-800 dark:text-trigo-300">
      {{ aviso }}
    </p>
    <p v-if="mes" class="text-tierra-600 dark:text-tierra-300">{{ mes }}</p>
    <p v-for="aviso in noVan" :key="aviso" class="text-tierra-600 dark:text-tierra-300">{{ aviso }}</p>
  </div>
</template>
