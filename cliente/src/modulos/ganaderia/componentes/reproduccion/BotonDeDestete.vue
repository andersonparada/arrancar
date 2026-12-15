<script setup lang="ts">
import { reactive } from 'vue';
import { Milk } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarUnidadDePeso } from '../../composables/animales/usar-unidad-de-peso';
import { desteteNuevo } from '../../composables/reproduccion/edicion-de-secado-y-destete';
import { usarVentanaDeDestete } from '../../composables/reproduccion/usar-ventanas-de-reproduccion';
import VentanaDeDestete from './VentanaDeDestete.vue';

/** El botón «Destetar» de la ficha de una cría, con su ventana. Al guardar avisa para que la ficha se recargue. */
const props = defineProps<{ animalId: string; rotulo: string }>();
const emit = defineEmits<{ listo: [] }>();
const destete = reactive(usarVentanaDeDestete(() => emit('listo')));
const unidad = usarUnidadDePeso();
</script>

<template>
  <BotonBase
    v-permiso="'ganaderia.reproduccion.crear'"
    variante="secundario"
    :icono="Milk"
    @click="destete.abrir(desteteNuevo({ id: props.animalId, rotulo: props.rotulo }))"
  >
    Destetar
  </BotonBase>
  <VentanaDeDestete
    v-model="destete.edicion"
    :errores="destete.errores"
    :enviando="destete.enviando"
    :unidad="unidad.unidad.value"
    @cerrar="destete.cerrar"
    @guardar="destete.guardar"
  />
</template>
