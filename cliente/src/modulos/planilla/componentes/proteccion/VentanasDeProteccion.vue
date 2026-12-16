<script setup lang="ts">
import type { usarProteccionDeMaternidad } from '../../composables/proteccion/usar-proteccion-de-maternidad';
import VentanaDeAnulacionDeProteccion from './VentanaDeAnulacionDeProteccion.vue';
import VentanaDeAutorizacion from './VentanaDeAutorizacion.vue';
import VentanaDeCierreDeProteccion from './VentanaDeCierreDeProteccion.vue';
import VentanaDeProteccion from './VentanaDeProteccion.vue';

/** Las ventanas de la sección «Embarazo y lactancia»: registrar o corregir, cerrar, anular y autorizar. */
const props = defineProps<{ seccion: ReturnType<typeof usarProteccionDeMaternidad> }>();
const { registro, cierre, anulacion, autorizacion } = props.seccion;
</script>

<template>
  <VentanaDeProteccion
    v-model="registro.edicion.value"
    :errores="registro.errores.value"
    :enviando="registro.enviando.value"
    :meses-propuestos="seccion.mesesPropuestos.value"
    @cerrar="registro.cerrar"
    @guardar="registro.guardar"
  />
  <VentanaDeCierreDeProteccion
    v-model="cierre.edicion.value"
    :errores="cierre.errores.value"
    :enviando="cierre.enviando.value"
    @cerrar="cierre.cerrar"
    @guardar="cierre.guardar"
  />
  <VentanaDeAnulacionDeProteccion
    v-model="anulacion.edicion.value"
    :errores="anulacion.errores.value"
    :enviando="anulacion.enviando.value"
    @cerrar="anulacion.cerrar"
    @guardar="anulacion.guardar"
  />
  <VentanaDeAutorizacion
    v-model="autorizacion.edicion.value"
    :errores="autorizacion.errores.value"
    :enviando="autorizacion.enviando.value"
    @cerrar="autorizacion.cerrar"
    @guardar="autorizacion.guardar"
  />
</template>
