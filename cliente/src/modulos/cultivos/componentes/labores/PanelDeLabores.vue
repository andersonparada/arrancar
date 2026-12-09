<script setup lang="ts">
import type { usarLabores } from '../../composables/labores/usar-labores';
import FiltrosDeLaboresDeCampo from './FiltrosDeLaboresDeCampo.vue';
import TarjetasDeLabores from './TarjetasDeLabores.vue';
import VentanaDeAnulacionDeLabor from './VentanaDeAnulacionDeLabor.vue';

/** Los filtros, las tarjetas y la ventana de anular de las labores; sirve en la lista y en la pestaña del ciclo. */
const props = defineProps<{ labores: ReturnType<typeof usarLabores>; conFiltroDeCiclo?: boolean }>();
const { filtros, anulacion } = props.labores;
</script>

<template>
  <div>
    <FiltrosDeLaboresDeCampo
      v-model="filtros"
      :ciclos="conFiltroDeCiclo ? labores.opcionesDeCiclo.value : null"
      :localidades="labores.opcionesDeLocalidad.value"
      :hay-filtros="labores.hayFiltros.value"
      @limpiar="labores.limpiar"
    />
    <TarjetasDeLabores
      :labores="labores.registros.value"
      :cargando="labores.cargando.value"
      :hay-filtros="labores.hayFiltros.value"
      @anular="anulacion.abrir"
    />
    <VentanaDeAnulacionDeLabor
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
