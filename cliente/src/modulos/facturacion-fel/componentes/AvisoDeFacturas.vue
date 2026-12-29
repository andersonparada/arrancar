<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink, useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  fraseDelAviso,
  fraseDePendientes,
  fraseDeRevision,
  seArreglaEnLaConexion,
} from '../composables/aviso-de-facturas';
import { usarAvisoDeFacturas } from '../composables/usar-aviso-de-facturas';

const ruta = useRoute();
const sesion = usarSesion();
const { aviso } = usarAvisoDeFacturas();
const enlace = 'inline-block font-medium text-red-900 underline underline-offset-2 dark:text-red-200';
</script>

<template>
  <div
    v-if="aviso"
    role="alert"
    class="mb-6 flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 print:hidden dark:border-red-800 dark:bg-red-950 dark:text-red-100"
  >
    <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div class="min-w-0">
      <p class="font-medium">{{ fraseDelAviso(aviso, formatearFechaHora(aviso.desde)) }}</p>
      <p v-if="fraseDePendientes(aviso)">{{ fraseDePendientes(aviso) }}</p>
      <p v-if="fraseDeRevision(aviso)">{{ fraseDeRevision(aviso) }}</p>
      <p class="mt-1 flex flex-wrap gap-x-4">
        <RouterLink
          v-if="ruta.path !== '/facturacion-fel/por-certificar'"
          to="/facturacion-fel/por-certificar"
          :class="enlace"
        >
          Ver las facturas por certificar
        </RouterLink>
        <RouterLink
          v-if="
            seArreglaEnLaConexion(aviso) &&
            sesion.puede('facturacion-fel.conexiones.ver') &&
            ruta.path !== '/facturacion-fel/certificador'
          "
          to="/facturacion-fel/certificador"
          :class="enlace"
        >
          Ir a Mi certificador
        </RouterLink>
      </p>
    </div>
  </div>
</template>
