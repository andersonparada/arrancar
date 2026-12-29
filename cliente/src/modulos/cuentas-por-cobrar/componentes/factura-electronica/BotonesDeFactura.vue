<script setup lang="ts">
import { Eye, FileCode, Printer, Share2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { AccionConLaFactura } from '../../composables/factura-electronica/usar-archivos-de-factura';

/** Lo que se hace con la factura ya certificada; el XML solo en la ficha. */
defineProps<{ tienePdf: boolean; tieneXml?: boolean; ocupado: AccionConLaFactura | null }>();
defineEmits<{ hacer: [accion: AccionConLaFactura] }>();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <template v-if="tienePdf">
      <BotonBase :icono="Eye" :cargando="ocupado === 'ver'" @click="$emit('hacer', 'ver')">Ver</BotonBase>
      <BotonBase
        variante="secundario"
        :icono="Printer"
        :cargando="ocupado === 'imprimir'"
        @click="$emit('hacer', 'imprimir')"
      >
        Imprimir
      </BotonBase>
      <BotonBase
        variante="secundario"
        :icono="Share2"
        :cargando="ocupado === 'compartir'"
        @click="$emit('hacer', 'compartir')"
      >
        Compartir
      </BotonBase>
    </template>
    <BotonBase
      v-if="tieneXml"
      variante="secundario"
      :icono="FileCode"
      :cargando="ocupado === 'xml'"
      @click="$emit('hacer', 'xml')"
    >
      XML
    </BotonBase>
  </div>
</template>
