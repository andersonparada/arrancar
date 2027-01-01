<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarSeRegistranFacturas } from '../../composables/documentos/usar-se-registran-facturas';
import AvisoSinDestinos from './AvisoSinDestinos.vue';

/** La pantalla que registra facturas: sin ningún destino activo, solo su título y el aviso de cómo conseguirlo. */
defineProps<{ titulo: string; volver: { texto: string; ruta: RouteLocationRaw } }>();
const hay = usarSeRegistranFacturas();
</script>

<template>
  <slot v-if="hay" />
  <div v-else>
    <EncabezadoPagina :titulo="titulo" :volver="volver" />
    <AvisoSinDestinos />
  </div>
</template>
