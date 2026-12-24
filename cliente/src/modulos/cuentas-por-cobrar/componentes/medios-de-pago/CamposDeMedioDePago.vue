<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeMedioDePago } from '../../composables/medios-de-pago/edicion-de-medio-de-pago';

/** Los campos del medio de pago; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeMedioDePago>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <p
      v-if="edicion.esDeSistema"
      class="rounded-xl bg-tierra-100 p-3 text-sm text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200"
    >
      Este medio viene con el sistema: puede cambiarle el nombre y si pide referencia, pero no inactivarlo ni cambiar si
      es efectivo.
    </p>
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoInterruptor
      v-model="edicion.esEfectivo"
      etiqueta="Es efectivo"
      descripcion="Solo el efectivo cuenta en el arqueo de la caja."
      :deshabilitado="edicion.id !== null"
    />
    <p v-if="edicion.id !== null && !edicion.esDeSistema" class="text-sm text-tierra-600 dark:text-tierra-300">
      Un medio de pago no cambia si es efectivo: inactívelo y cree otro.
    </p>
    <CampoInterruptor
      v-model="edicion.pideReferencia"
      etiqueta="Pide referencia"
      descripcion="Al cobrar se pedirá el número de boleta, de autorización o de cheque."
    />
    <CampoInterruptor
      v-model="edicion.activo"
      etiqueta="Activo"
      descripcion="Un medio inactivo ya no se ofrece al cobrar."
      :deshabilitado="edicion.esDeSistema"
    />
  </div>
</template>
