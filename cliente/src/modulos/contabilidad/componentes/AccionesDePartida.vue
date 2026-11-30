<script setup lang="ts">
import { Ban, Check, Pencil, Send, Trash2, Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { AccionesDePartida } from '../composables/estado-de-partida';

/** Los botones de la ficha: solo los que corresponden al estado y a los permisos de quien mira. */
defineProps<{ acciones: AccionesDePartida; ocupado: boolean }>();
const emit = defineEmits<{
  editar: [];
  enviar: [];
  contabilizar: [];
  aprobar: [];
  devolver: [];
  reversar: [];
  anular: [];
  eliminar: [];
}>();
</script>

<template>
  <BotonBase v-if="acciones.editar" variante="secundario" :icono="Pencil" @click="emit('editar')">Editar</BotonBase>
  <BotonBase v-if="acciones.enviar" :icono="Send" :deshabilitado="ocupado" @click="emit('enviar')"
    >Enviar a aprobar</BotonBase
  >
  <BotonBase v-if="acciones.contabilizar" :icono="Check" :deshabilitado="ocupado" @click="emit('contabilizar')"
    >Contabilizar</BotonBase
  >
  <BotonBase v-if="acciones.aprobar" :icono="Check" :deshabilitado="ocupado" @click="emit('aprobar')"
    >Aprobar</BotonBase
  >
  <BotonBase
    v-if="acciones.devolver"
    variante="secundario"
    :icono="Undo2"
    :deshabilitado="ocupado"
    @click="emit('devolver')"
    >Devolver</BotonBase
  >
  <BotonBase
    v-if="acciones.reversar"
    variante="secundario"
    :icono="Undo2"
    :deshabilitado="ocupado"
    @click="emit('reversar')"
    >Reversar</BotonBase
  >
  <BotonBase v-if="acciones.anular" variante="peligro" :icono="Ban" :deshabilitado="ocupado" @click="emit('anular')"
    >Anular</BotonBase
  >
  <BotonBase
    v-if="acciones.eliminar"
    variante="peligro"
    :icono="Trash2"
    :deshabilitado="ocupado"
    @click="emit('eliminar')"
    >Eliminar</BotonBase
  >
</template>
