<script setup lang="ts">
import { reactive } from 'vue';
import { usarSanidadDelAnimal } from '../../composables/sanidad/usar-sanidad-del-animal';
import SanidadDelAnimal from './SanidadDelAnimal.vue';
import VentanaDeAnulacionDeAplicacion from './VentanaDeAnulacionDeAplicacion.vue';
import VentanaDeAplicacion from './VentanaDeAplicacion.vue';

/** La pestaña Sanidad de la ficha del animal con sus ventanas de aplicar y de anular. */
const props = defineProps<{ animalId: string }>();
const s = usarSanidadDelAnimal(props.animalId);
const ventana = reactive(s.ventana);
const referencias = reactive(s.referencias);
</script>

<template>
  <SanidadDelAnimal
    :sanidad="s.sanidad.value"
    @aplicar="ventana.abrir"
    @anular="s.pedirAnulacion"
    @eliminar="s.eliminar"
  />
  <VentanaDeAplicacion
    v-model="ventana.edicion"
    :productos="s.productos.value"
    :referencias="referencias"
    :errores="ventana.errores"
    :enviando="ventana.enviando"
    @cerrar="ventana.edicion.abierta = false"
    @guardar="ventana.guardar"
  />
  <VentanaDeAnulacionDeAplicacion
    v-model="s.motivo.value"
    :aplicacion="s.anulando.value"
    :errores="s.erroresDeAnulacion.value"
    :enviando="s.enviandoAnulacion.value"
    @cerrar="s.anulando.value = null"
    @guardar="s.anular"
  />
</template>
