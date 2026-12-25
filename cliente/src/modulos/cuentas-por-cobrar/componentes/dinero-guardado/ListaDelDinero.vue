<script setup lang="ts">
import type { Component } from 'vue';
import { RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';

/** El marco de una lista: cargando, falló, vacía o con sus tarjetas. */
defineProps<{
  cargando: boolean;
  fallo: boolean;
  vacia: boolean;
  icono: Component;
  tituloSinDatos: string;
  textoSinDatos: string;
}>();
const emit = defineEmits<{ reintentar: [] }>();
</script>

<template>
  <p v-if="cargando && vacia" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="fallo && vacia"
    :icono="RefreshCw"
    titulo="No se pudo traer la lista"
    descripcion="Revise su conexión e inténtelo de nuevo."
  >
    <BotonBase variante="secundario" @click="emit('reintentar')">Reintentar</BotonBase>
  </EstadoVacio>
  <EstadoVacio v-else-if="vacia" :icono="icono" :titulo="tituloSinDatos" :descripcion="textoSinDatos" />
  <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
    <slot />
  </ul>
</template>
