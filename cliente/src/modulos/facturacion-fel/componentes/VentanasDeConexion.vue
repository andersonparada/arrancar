<script setup lang="ts">
import { reactive } from 'vue';
import type { usarFacturaDePrueba } from '../composables/usar-factura-de-prueba';
import type { usarReanudacion } from '../composables/usar-reanudacion';
import VentanaDeFacturaDePrueba from './VentanaDeFacturaDePrueba.vue';
import VentanaDeReanudacion from './VentanaDeReanudacion.vue';

/** Las ventanas de la factura de prueba y de reanudar. Reciben su composable para no repartir ocho valores. */
const props = defineProps<{
  prueba: ReturnType<typeof usarFacturaDePrueba>;
  reanudacion: ReturnType<typeof usarReanudacion>;
}>();
const prueba = reactive(props.prueba);
const reanudacion = reactive(props.reanudacion);
</script>

<template>
  <VentanaDeFacturaDePrueba
    v-model="prueba.establecimiento"
    :abierta="!!prueba.conexion"
    :nombre="prueba.conexion?.nombre ?? ''"
    :resultado="prueba.resultado"
    :errores="prueba.errores"
    :enviando="prueba.enviando"
    @enviar="prueba.mandar"
    @cerrar="prueba.cerrar"
  />
  <VentanaDeReanudacion
    v-model="reanudacion.motivo"
    :abierta="!!reanudacion.conexion"
    :nombre="reanudacion.conexion?.nombre ?? ''"
    :causa="reanudacion.conexion?.motivoDeDetencion ?? null"
    :errores="reanudacion.errores"
    :enviando="reanudacion.enviando"
    @reanudar="reanudacion.reanudar"
    @cerrar="reanudacion.cerrar"
  />
</template>
