<script setup lang="ts">
import { usarProduccionesEsperadas } from '../../composables/producciones-esperadas/usar-producciones-esperadas';
import type { Ciclo } from '../../servicios/ciclos.api';
import PanelDeProduccionEsperada from './PanelDeProduccionEsperada.vue';

/** La pestaña «Producción esperada»: pide los datos al abrirse, no antes. */
const props = defineProps<{ ciclo: Ciclo; editable: boolean }>();
const produccion = usarProduccionesEsperadas(props.ciclo.id, props.ciclo);
</script>

<template>
  <PanelDeProduccionEsperada :produccion="produccion" :editable="editable" />
</template>
