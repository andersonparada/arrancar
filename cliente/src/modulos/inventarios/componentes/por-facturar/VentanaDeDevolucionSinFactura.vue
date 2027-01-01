<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeDevolucion } from '../../composables/por-facturar/edicion-de-cierres';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import CantidadesPendientes from './CantidadesPendientes.vue';

defineProps<{ abierta: boolean; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeDevolucion>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Devolver al proveedor" @cerrar="emit('cerrar')">
    <form id="form-de-devolucion-sin-factura" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CantidadesPendientes v-model="edicion.renglones" :errores="errores" />
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" :error="errores.fecha" />
      <CampoTexto v-model="edicion.motivo" etiqueta="Por qué se devuelve" requerido :error="errores.motivo" />
      <CampoTexto v-model="edicion.seLaLlevo" etiqueta="Quién se la llevó" requerido :error="errores.seLaLlevo" />
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-devolucion-sin-factura" :cargando="enviando">Devolver</BotonBase>
    </template>
  </VentanaModal>
</template>
