<script setup lang="ts">
import type { Ref } from 'vue';
import type { EdicionDeDocumento } from '../../composables/documentos/edicion-de-documento';
import type { PagoDelRegistro } from '../../composables/pagos/usar-pago-del-registro';
import TarjetaDePago from './TarjetaDePago.vue';

/** La tarjeta del pago dentro del formulario; solo con el destino «Compras ya pagadas». */
const props = defineProps<{
  registro: { pago: PagoDelRegistro; erroresDelEnvio: { value: Record<string, string> } };
}>();
const edicion = defineModel<EdicionDeDocumento>({ required: true });
const { pago, erroresDelEnvio } = props.registro;
</script>

<template>
  <TarjetaDePago
    v-if="pago.conPagos.value"
    v-model:pago="edicion.pago"
    v-model:dinero="edicion.dinero"
    :es-nota="pago.esNota.value"
    :pregunta-el-dinero="pago.preguntaElDinero.value"
    :opciones="pago.opciones.value"
    :factura="pago.factura.value"
    :errores="erroresDelEnvio"
  />
</template>
