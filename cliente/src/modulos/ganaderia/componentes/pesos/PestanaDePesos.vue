<script setup lang="ts">
import { reactive } from 'vue';
import { usarPesosDelAnimal } from '../../composables/pesos/usar-pesos-del-animal';
import PesosDelAnimal from './PesosDelAnimal.vue';
import VentanaDePesaje from './VentanaDePesaje.vue';

/** La pestaña Pesos de la ficha del animal con su ventana de pesar y corregir. */
const props = defineProps<{ animalId: string }>();
const p = usarPesosDelAnimal(props.animalId);
const ventana = reactive(p.ventana);
</script>

<template>
  <PesosDelAnimal
    :historial="p.historial.value"
    :unidad="p.unidad.unidad.value"
    :mostrar="p.unidad.mostrar"
    @pesar="ventana.abrir()"
    @corregir="ventana.abrir"
    @eliminar="p.eliminar"
  />
  <VentanaDePesaje
    v-model="ventana.edicion"
    :errores="ventana.errores"
    :enviando="ventana.enviando"
    :unidad="p.unidad.unidad.value"
    @cerrar="ventana.edicion.abierta = false"
    @guardar="ventana.guardar"
  />
</template>
