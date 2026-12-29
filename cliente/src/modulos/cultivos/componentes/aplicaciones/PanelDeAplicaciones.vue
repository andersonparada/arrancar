<script setup lang="ts">
import type { usarAplicaciones } from '../../composables/aplicaciones/usar-aplicaciones';
import FiltrosDeLaboresDeCampo from '../labores/FiltrosDeLaboresDeCampo.vue';
import TarjetasDeAplicaciones from './TarjetasDeAplicaciones.vue';
import VentanaDeAnulacionDeAplicacion from './VentanaDeAnulacionDeAplicacion.vue';

/** Los filtros, las tarjetas y la ventana de anular de las aplicaciones; sirve en la lista y en la pestaña del ciclo. */
const props = defineProps<{ aplicaciones: ReturnType<typeof usarAplicaciones>; conFiltroDeCiclo?: boolean }>();
const { filtros, anulacion } = props.aplicaciones;
</script>

<template>
  <div>
    <FiltrosDeLaboresDeCampo
      v-model="filtros"
      etiqueta="Filtrar aplicaciones"
      :ciclos="conFiltroDeCiclo ? aplicaciones.opcionesDeCiclo.value : null"
      :localidades="aplicaciones.opcionesDeLocalidad.value"
      :hay-filtros="aplicaciones.hayFiltros.value"
      @limpiar="aplicaciones.limpiar"
    />
    <p v-if="aplicaciones.registros.value.length" class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
      Cada monto es el del día en que se aplicó. Si después cambió el costo de la compra (por ejemplo, al llegar la
      factura), la diferencia se ve en los costos de la siembra.
    </p>
    <TarjetasDeAplicaciones
      :aplicaciones="aplicaciones.registros.value"
      :cargando="aplicaciones.cargando.value"
      :hay-filtros="aplicaciones.hayFiltros.value"
      @anular="anulacion.abrir"
    />
    <VentanaDeAnulacionDeAplicacion
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :resumen="anulacion.resumen()"
      @cerrar="anulacion.cerrar"
      @anular="anulacion.guardar"
    />
  </div>
</template>
