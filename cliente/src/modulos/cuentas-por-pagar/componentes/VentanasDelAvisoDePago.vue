<script setup lang="ts">
import VentanaDeCancelacionDeCorreo from '@/modulos/core/componentes/correo/VentanaDeCancelacionDeCorreo.vue';
import type { usarAvisoDePago } from '../composables/pagos/usar-aviso-de-pago';
import VentanaDeAvisoDePago from './VentanaDeAvisoDePago.vue';

/** Las ventanas del aviso de pago por correo: enviarlo y cancelar uno que aún no salió. */
const props = defineProps<{ acciones: ReturnType<typeof usarAvisoDePago> }>();
const { aviso, envio, cancelacion } = props.acciones;
</script>

<template>
  <template v-if="aviso">
    <VentanaDeAvisoDePago
      v-model="envio.edicion.value"
      :aviso="aviso"
      :enviando="envio.enviando.value"
      @cerrar="envio.cerrar"
      @alternar="envio.alternar"
      @enviar="envio.confirmar"
    />
    <VentanaDeCancelacionDeCorreo
      v-model="cancelacion.motivo.value"
      :abierta="cancelacion.abierta.value"
      :asunto="aviso.vistaPrevia.asunto"
      :errores="cancelacion.errores.value"
      :enviando="cancelacion.enviando.value"
      @cerrar="cancelacion.cerrar"
      @confirmar="cancelacion.confirmar"
    />
  </template>
</template>
