<script setup lang="ts">
import type { usarInventario } from '../../composables/inventarios/usar-inventario';
import type { usarPropuestasDeInventario } from '../../composables/inventarios/usar-propuestas-de-inventario';
import type { Inventario } from '../../servicios/inventarios.api';
import VentanaDeMotivo from '../comunes/VentanaDeMotivo.vue';
import VentanaDeTraslado from '../traslados/VentanaDeTraslado.vue';
import { tituloDeInventario } from '../../composables/inventarios/edicion-de-inventario';
import VentanaDeCierreDeInventario from './VentanaDeCierreDeInventario.vue';
import VentanaDeFaltantes from './VentanaDeFaltantes.vue';

/** Las ventanas de la pantalla de un inventario: cerrar, anular, dar de baja los faltantes y trasladar. */
const props = defineProps<{
  inventario: Inventario;
  cierre: ReturnType<typeof usarInventario>['cierre'];
  anulacion: ReturnType<typeof usarInventario>['anulacion'];
  propuestas: ReturnType<typeof usarPropuestasDeInventario>;
}>();
// Los composables no cambian durante la vida de la pantalla: se toman una vez para enlazar los modelos.
const { cierre, anulacion, propuestas } = props;
</script>

<template>
  <VentanaDeCierreDeInventario
    v-model="cierre.edicion.value"
    :inventario="inventario"
    :enviando="cierre.enviando.value"
    :errores="cierre.errores.value"
    @cerrar="cierre.edicion.value.abierta = false"
    @guardar="cierre.guardar"
  />
  <VentanaDeMotivo
    v-model:motivo="anulacion.motivo.value"
    :abierta="anulacion.abierta.value"
    :titulo="`Anular ${tituloDeInventario(inventario)}`"
    texto="Se descarta este inventario y lo contado se pierde; no se da de baja ni se traslada nada. Solo se puede anular mientras está en curso."
    accion="Anular"
    :errores="anulacion.errores.value"
    :enviando="anulacion.enviando.value"
    @cerrar="anulacion.cerrar"
    @confirmar="anulacion.confirmar"
  />
  <VentanaDeFaltantes
    v-model="propuestas.bajas.edicion.value"
    :cantidad="propuestas.bajas.elegidas.value.length"
    :errores="propuestas.bajas.errores.value"
    :enviando="propuestas.bajas.enviando.value"
    @cerrar="propuestas.bajas.edicion.value.abierta = false"
    @guardar="propuestas.bajas.guardar"
  />
  <VentanaDeTraslado
    v-model="propuestas.traslado.edicion.value"
    :abierta="propuestas.traslado.ventanaAbierta.value"
    :activos="propuestas.traslado.activos.value"
    :opciones="propuestas.traslado.opciones.value"
    :errores="propuestas.traslado.errores.value"
    :enviando="propuestas.traslado.enviando.value"
    @cerrar="propuestas.traslado.cerrar"
    @guardar="propuestas.traslado.trasladar"
  />
</template>
