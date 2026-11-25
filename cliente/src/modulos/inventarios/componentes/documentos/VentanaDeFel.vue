<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeFelAbierta } from '../../composables/documentos/usar-fel-de-documento';
import CamposDeFel from './CamposDeFel.vue';

/** Anotar o corregir la factura FEL de una salida especial. Queda en la auditoría. */
defineProps<{ enviando: boolean; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeFelAbierta>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Factura FEL de la salida" @cerrar="emit('cerrar')">
    <form id="form-de-fel" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">
        Anote la factura que emitió por esta salida. El número y la autorización van juntos; si se equivocó, corríjalos
        aquí y el cambio queda registrado.
      </p>
      <CamposDeFel
        v-model:serie-fel="edicion.serieFel"
        v-model:numero-fel="edicion.numeroFel"
        v-model:autorizacion-fel="edicion.autorizacionFel"
        :errores="errores"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-fel" :cargando="enviando">Guardar factura</BotonBase>
    </template>
  </VentanaModal>
</template>
