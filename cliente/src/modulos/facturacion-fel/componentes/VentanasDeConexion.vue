<script setup lang="ts">
import { reactive } from 'vue';
import type { usarCambioDeCertificador } from '../composables/usar-cambio-de-certificador';
import type { usarFacturaDePrueba } from '../composables/usar-factura-de-prueba';
import type { usarReanudacion } from '../composables/usar-reanudacion';
import VentanaDeCambioDeCertificador from './VentanaDeCambioDeCertificador.vue';
import VentanaDeFacturaDePrueba from './VentanaDeFacturaDePrueba.vue';
import VentanaDeReanudacion from './VentanaDeReanudacion.vue';

/** Las ventanas de la factura de prueba, de reanudar y de cambiar de certificador. Reciben su composable para no repartir ocho valores. */
const props = defineProps<{
  prueba: ReturnType<typeof usarFacturaDePrueba>;
  reanudacion: ReturnType<typeof usarReanudacion>;
  cambio: ReturnType<typeof usarCambioDeCertificador>;
}>();
const cambio = reactive(props.cambio);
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
  <VentanaDeCambioDeCertificador
    v-model="cambio.nuevaId"
    :conexion="cambio.conexion"
    :modo="cambio.modo"
    :situacion="cambio.situacion"
    :enviando="cambio.enviando"
    :errores="cambio.errores"
    @confirmar="cambio.confirmar"
    @cerrar="cambio.cerrar"
  />
</template>
