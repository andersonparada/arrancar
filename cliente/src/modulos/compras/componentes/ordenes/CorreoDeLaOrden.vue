<script setup lang="ts">
import { Mail } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { Destinatario } from '../../servicios/ordenes.api';

defineProps<{ destinatarios: Destinatario[]; enviando: boolean }>();
defineEmits<{ enviar: [] }>();
const elegidos = defineModel<string[]>({ required: true });
</script>

<template>
  <fieldset class="flex flex-col gap-2 border-t border-tierra-100 pt-4 dark:border-tierra-800">
    <legend class="text-sm font-medium">Por correo, con el PDF adjunto</legend>
    <p v-if="!destinatarios.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Este proveedor no tiene correo guardado. Agréguelo en su ficha y vuelva aquí.
    </p>
    <label v-for="destinatario in destinatarios" :key="destinatario.origenId" class="flex items-start gap-2 text-sm">
      <input v-model="elegidos" type="checkbox" class="mt-0.5 rounded" :value="destinatario.origenId" />
      <span class="min-w-0">
        {{ destinatario.nombre }}
        <span class="block text-xs break-all text-tierra-600 dark:text-tierra-300">{{ destinatario.direccion }}</span>
      </span>
    </label>
    <BotonBase
      v-if="destinatarios.length"
      variante="secundario"
      :icono="Mail"
      :cargando="enviando"
      :deshabilitado="!elegidos.length"
      @click="$emit('enviar')"
    >
      Enviar por correo
    </BotonBase>
  </fieldset>
</template>
