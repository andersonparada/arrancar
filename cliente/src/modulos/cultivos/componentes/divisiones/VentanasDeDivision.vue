<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { usarDivisiones } from '../../composables/divisiones/usar-divisiones';
import type { Ciclo } from '../../servicios/ciclos.api';
import { usarAjustesDeSuperficie } from '../../composables/superficie/usar-ajustes-de-superficie';
import VentanaDeDeshacerDivision from './VentanaDeDeshacerDivision.vue';
import VentanaDeDivision from './VentanaDeDivision.vue';

/** Las ventanas de dividir el ciclo y de deshacer una división; las abren el botón de la ficha y el panel. */
const props = defineProps<{ divisiones: ReturnType<typeof usarDivisiones>; ciclo: Ciclo }>();
const { dividir, deshacer } = props.divisiones;
const { ajustes, mostrar } = usarAjustesDeSuperficie();
const puedeCopiar = computed(() => usarSesion().puede('cultivos.ciclos.editar'));
</script>

<template>
  <VentanaDeDivision
    v-model="dividir.edicion.value"
    :errores="dividir.errores.value"
    :enviando="dividir.enviando.value"
    :ciclo="ciclo.nombre"
    :destinos="divisiones.destinos.value"
    :ajustes="ajustes"
    :mostrar="mostrar"
    :puede-copiar-presupuesto="puedeCopiar"
    :destino-exigido="divisiones.destinoExigido.value"
    :hay-destinos-por-activar="divisiones.hayDestinosPorActivar.value"
    @cerrar="dividir.cerrar"
    @guardar="dividir.guardar"
  />
  <VentanaDeDeshacerDivision
    v-model="deshacer.edicion.value"
    :errores="deshacer.errores.value"
    :enviando="deshacer.enviando.value"
    @cerrar="deshacer.cerrar"
    @deshacer="deshacer.guardar"
  />
</template>
