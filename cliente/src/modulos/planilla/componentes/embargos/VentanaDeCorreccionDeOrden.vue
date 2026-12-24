<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { usarCorreccionDeLaOrden } from '../../composables/embargos/usar-correccion-de-la-orden';
import CamposDeLaCorreccion from './CamposDeLaCorreccion.vue';

/** Corregir por partes una orden ya registrada, sin tocar lo que ya se usó en una planilla. */
const props = defineProps<{ pantalla: ReturnType<typeof usarCorreccionDeLaOrden> }>();
const { ventana, errores, enviando } = props.pantalla;
</script>

<template>
  <VentanaModal :abierta="ventana !== null" titulo="Corregir datos de la orden" ancha @cerrar="pantalla.cerrar">
    <form v-if="ventana" id="form-correccion-de-orden" @submit.prevent="pantalla.guardar">
      <CamposDeLaCorreccion v-model="ventana" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-correccion-de-orden" :cargando="enviando">Revisar y guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
