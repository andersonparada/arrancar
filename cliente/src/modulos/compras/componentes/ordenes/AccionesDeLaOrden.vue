<script setup lang="ts">
import { Ban, CheckCheck, Copy, FileText, PackageCheck, Pencil, Send, Share2, Trash2 } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { AccionesDeOrden } from '../../servicios/ordenes.api';

defineProps<{ acciones: AccionesDeOrden }>();
// Corregir o pedir otra vez es escribir precios: el servidor pide también verlos.
const vePrecios = usarSesion().puede('compras.ordenes.ver-precios');
defineEmits<{
  enviar: [];
  compartir: [];
  recibir: [];
  pdf: [];
  corregir: [];
  copiar: [];
  cerrar: [];
  anular: [];
  eliminar: [];
}>();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <span v-if="acciones.recibir" v-permiso="'compras.recepciones.crear'" class="contents">
      <BotonBase :icono="PackageCheck" @click="$emit('recibir')">Anotar lo que llegó</BotonBase>
    </span>
    <span v-if="acciones.enviar" v-permiso="'compras.ordenes.enviar'" class="contents">
      <BotonBase :icono="Send" @click="$emit('enviar')">Enviar la orden</BotonBase>
    </span>
    <span v-if="acciones.compartir" v-permiso="'compras.ordenes.enviar'" class="contents">
      <BotonBase :icono="Share2" @click="$emit('compartir')">Mandar al proveedor</BotonBase>
    </span>
    <BotonBase variante="secundario" :icono="FileText" @click="$emit('pdf')">Ver PDF</BotonBase>
    <span v-if="acciones.corregir && vePrecios" v-permiso="'compras.ordenes.editar'" class="contents">
      <BotonBase variante="secundario" :icono="Pencil" @click="$emit('corregir')">Corregir</BotonBase>
    </span>
    <span v-if="vePrecios" v-permiso="'compras.ordenes.crear'" class="contents">
      <BotonBase variante="secundario" :icono="Copy" @click="$emit('copiar')">Pedir otra vez</BotonBase>
    </span>
    <span v-if="acciones.cerrar" v-permiso="'compras.ordenes.cerrar'" class="contents">
      <BotonBase variante="fantasma" :icono="CheckCheck" @click="$emit('cerrar')">Cerrar</BotonBase>
    </span>
    <span v-if="acciones.anular" v-permiso="'compras.ordenes.anular'" class="contents">
      <BotonBase variante="fantasma" :icono="Ban" @click="$emit('anular')">Anular</BotonBase>
    </span>
    <span v-if="acciones.eliminar" v-permiso="'compras.ordenes.eliminar'" class="contents">
      <BotonBase variante="fantasma" :icono="Trash2" @click="$emit('eliminar')">Eliminar</BotonBase>
    </span>
  </div>
</template>
