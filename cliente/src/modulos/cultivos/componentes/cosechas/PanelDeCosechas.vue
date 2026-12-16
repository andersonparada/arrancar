<script setup lang="ts">
import type { usarCosechas } from '../../composables/cosechas/usar-cosechas';
import FiltrosDeLaboresDeCampo from '../labores/FiltrosDeLaboresDeCampo.vue';
import TarjetasDeCosechas from './TarjetasDeCosechas.vue';
import VentanaDeAnulacionDeCosecha from './VentanaDeAnulacionDeCosecha.vue';

/** Los filtros, las tarjetas y la ventana de anular de las cosechas; sirve en la lista y en la pestaña del ciclo. */
const props = defineProps<{ cosechas: ReturnType<typeof usarCosechas>; conFiltroDeCiclo?: boolean }>();
const { filtros, anulacion } = props.cosechas;
</script>

<template>
  <div>
    <FiltrosDeLaboresDeCampo
      v-model="filtros"
      etiqueta="Filtrar cosechas"
      :ciclos="conFiltroDeCiclo ? cosechas.opcionesDeCiclo.value : null"
      :localidades="cosechas.opcionesDeLocalidad.value"
      :hay-filtros="cosechas.hayFiltros.value"
      @limpiar="cosechas.limpiar"
    />
    <TarjetasDeCosechas
      :cosechas="cosechas.registros.value"
      :cargando="cosechas.cargando.value"
      :hay-filtros="cosechas.hayFiltros.value"
      @anular="anulacion.abrir"
    />
    <VentanaDeAnulacionDeCosecha
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
