<script setup lang="ts">
import { FileText } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { nombreDeLaCausa, numeroDelActa, tituloDelActa } from '../../composables/bajas/edicion-del-acta';
import type { Baja } from '../../servicios/bajas.api';
import ListaDeAvisosDeBaja from './ListaDeAvisosDeBaja.vue';

/** Lo que dice la ficha de un activo dado de baja: el acta, sus documentos y los avisos que sigan vigentes. */
defineProps<{ baja: Baja }>();
</script>

<template>
  <TarjetaBase class="space-y-3" aria-label="Baja del activo">
    <h2 class="text-base font-semibold">
      {{ tituloDelActa(baja.acto.causa) }} {{ numeroDelActa(baja.anioDeNumero, baja.numero) }}
    </h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ nombreDeLaCausa(baja.acto.causa) }} el {{ formatearFecha(baja.fecha) }}, autorizada por
      {{ baja.autorizadaPor }}.
      {{ baja.tieneActa ? 'El acta firmada está adjunta.' : 'Falta subir el acta firmada.' }}
      <template v-if="baja.estado === 'anulada'"> Esta baja fue anulada.</template>
    </p>
    <RouterLink
      v-permiso="'activos-fijos.activos.ver'"
      :to="{ name: 'activos-fijos.acta-de-baja', params: { bajaId: baja.id } }"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
    >
      <FileText class="size-4" aria-hidden="true" />
      Ver, imprimir o subir el acta
    </RouterLink>
    <ListaDeAvisosDeBaja :avisos="baja.avisos" />
  </TarjetaBase>
</template>
