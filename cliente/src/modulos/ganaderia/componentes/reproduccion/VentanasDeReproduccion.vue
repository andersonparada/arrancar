<script setup lang="ts">
import { reactive } from 'vue';
import { usarUnidadDePeso } from '../../composables/animales/usar-unidad-de-peso';
import type { usarVentanasDeReproduccion } from '../../composables/reproduccion/usar-ventanas-de-reproduccion';
import VentanaDeDestete from './VentanaDeDestete.vue';
import VentanaDeCamada from './VentanaDeCamada.vue';
import VentanaDeDesteteDeCamada from './VentanaDeDesteteDeCamada.vue';
import VentanaDeDiagnostico from './VentanaDeDiagnostico.vue';
import VentanaDeParto from './VentanaDeParto.vue';
import VentanaDeSecado from './VentanaDeSecado.vue';
import VentanaDeServicio from './VentanaDeServicio.vue';

/** Las ventanas de captura de la reproducción; quien las usa solo llama a `abrir` de la que necesite. */
const props = defineProps<{ ventanas: ReturnType<typeof usarVentanasDeReproduccion> }>();
const v = reactive(props.ventanas);
const unidad = usarUnidadDePeso();
</script>

<template>
  <VentanaDeServicio
    v-model="v.servicio.edicion"
    :errores="v.servicio.errores"
    :enviando="v.servicio.enviando"
    @cerrar="v.servicio.cerrar"
    @guardar="v.servicio.guardar"
  />
  <VentanaDeDiagnostico
    v-model="v.diagnostico.edicion"
    :errores="v.diagnostico.errores"
    :enviando="v.diagnostico.enviando"
    @cerrar="v.diagnostico.cerrar"
    @guardar="v.diagnostico.guardar"
  />
  <VentanaDeParto
    v-model="v.parto.edicion"
    :errores="v.parto.errores"
    :enviando="v.parto.enviando"
    :unidad="unidad.unidad.value"
    @cerrar="v.parto.cerrar"
    @guardar="v.parto.guardar"
  />
  <VentanaDeCamada
    v-model="v.camada.edicion"
    :errores="v.camada.errores"
    :enviando="v.camada.enviando"
    :unidad="v.camada.unidad"
    @cerrar="v.camada.cerrar"
    @guardar="v.camada.guardar"
    @lote-creado="v.camada.elegirLoteNuevo"
  />
  <VentanaDeDesteteDeCamada
    v-model="v.desteteDeCamada.edicion"
    :errores="v.desteteDeCamada.errores"
    :enviando="v.desteteDeCamada.enviando"
    :unidad="v.desteteDeCamada.unidad"
    @cerrar="v.desteteDeCamada.cerrar"
    @guardar="v.desteteDeCamada.guardar"
    @lote-creado="v.desteteDeCamada.elegirLoteNuevo"
  />
  <VentanaDeSecado
    v-model="v.secado.edicion"
    :errores="v.secado.errores"
    :enviando="v.secado.enviando"
    @cerrar="v.secado.cerrar"
    @guardar="v.secado.guardar"
  />
  <VentanaDeDestete
    v-model="v.destete.edicion"
    :errores="v.destete.errores"
    :enviando="v.destete.enviando"
    :unidad="unidad.unidad.value"
    @cerrar="v.destete.cerrar"
    @guardar="v.destete.guardar"
  />
</template>
