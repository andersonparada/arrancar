<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { usarCorreccionDeDeposito } from '../../composables/depositos/usar-correccion-de-deposito';
import VentanaDeSegundaPersona from '../VentanaDeSegundaPersona.vue';
import VentanaDeDeposito from './VentanaDeDeposito.vue';

/** La ventana «Corregir depósito», ya conectada a su estado. */
const props = defineProps<{ correccion: ReturnType<typeof usarCorreccionDeDeposito> }>();
// La ventana llena la referencia del composable.
const { edicion } = props.correccion;
</script>

<template>
  <VentanaDeDeposito
    v-model="edicion"
    titulo="Corregir depósito"
    texto-del-boton="Guardar la corrección"
    :abierta="correccion.abierta.value"
    :enviando="correccion.enviando.value"
    :cargando="correccion.cargando.value"
    :errores="correccion.errores.value"
    :recibos="correccion.recibos.value"
    :cuentas="correccion.cuentas.opciones.value"
    :aviso-de-cuentas="correccion.cuentas.motivoDeFalla.value"
    :calculo="correccion.calculo.value"
    :tope-centavos="correccion.tope.value"
    al-corregir
    @cerrar="correccion.cerrar"
    @guardar="correccion.guardar"
    @alternar="correccion.alternar"
    @marcar-todos="correccion.marcarTodos"
  >
    <p
      v-if="correccion.avisoDeFaltante.value"
      class="text-sm font-semibold text-red-700 dark:text-red-400"
      role="alert"
    >
      {{ correccion.avisoDeFaltante.value }}
    </p>
    <CampoTexto
      v-model="edicion.motivoDeCorreccion"
      etiqueta="Qué estaba mal"
      multilinea
      requerido
      :longitud-maxima="300"
      ayuda="El depósito anterior queda anulado y este lo reemplaza. Queda en la auditoría."
      :error="correccion.errores.value.motivoDeCorreccion"
    />
  </VentanaDeDeposito>
  <VentanaDeSegundaPersona :autorizacion="correccion.segunda.ventana" />
</template>
