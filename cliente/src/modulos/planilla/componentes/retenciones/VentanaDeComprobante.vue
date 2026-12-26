<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import type { EdicionDeComprobante } from '../../composables/retenciones/usar-ficha-de-pago-de-retencion';

/** El recibo que dejó quien recibió el dinero. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeComprobante>({ required: true });
const hoy = fechaDeHoy();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Comprobante del pago" @cerrar="emit('cerrar')">
    <form id="form-comprobante" class="space-y-3" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.numero"
        etiqueta="Número del recibo o comprobante"
        requerido
        :longitud-maxima="60"
        :error="errores.numero"
      />
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :maximo="hoy" :error="errores.fecha" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-comprobante" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
