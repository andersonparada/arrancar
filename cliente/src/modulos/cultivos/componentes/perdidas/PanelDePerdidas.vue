<script setup lang="ts">
import type { usarPerdidas } from '../../composables/perdidas/usar-perdidas';
import FiltrosDeLaboresDeCampo from '../labores/FiltrosDeLaboresDeCampo.vue';
import TarjetasDePerdidas from './TarjetasDePerdidas.vue';
import VentanaDeAnulacionDePerdida from './VentanaDeAnulacionDePerdida.vue';

/** Los filtros, las tarjetas y la ventana de anular de las pérdidas; sirve en la lista y en la pestaña del ciclo. */
const props = defineProps<{ perdidas: ReturnType<typeof usarPerdidas>; conFiltroDeCiclo?: boolean }>();
const { filtros, anulacion } = props.perdidas;
</script>

<template>
  <div>
    <FiltrosDeLaboresDeCampo
      v-model="filtros"
      etiqueta="Filtrar perdidas"
      :ciclos="conFiltroDeCiclo ? perdidas.opcionesDeCiclo.value : null"
      :localidades="perdidas.opcionesDeLocalidad.value"
      :hay-filtros="perdidas.hayFiltros.value"
      @limpiar="perdidas.limpiar"
    />
    <TarjetasDePerdidas
      :perdidas="perdidas.registros.value"
      :cargando="perdidas.cargando.value"
      :hay-filtros="perdidas.hayFiltros.value"
      @anular="anulacion.abrir"
    />
    <VentanaDeAnulacionDePerdida
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
