<script setup lang="ts">
import { RouterLink } from 'vue-router';

/** Tras anular lo que dejó una venta anulada: registrar el documento que sí corresponde, con sus permisos. */
const ENLACES = [
  { texto: 'Registrar un ajuste', permiso: 'inventarios.ajustes.crear', ruta: 'inventarios.ajustes.nuevo' },
  {
    texto: 'Registrar una salida especial',
    permiso: 'inventarios.salidas-especiales.crear',
    ruta: 'inventarios.movimientos.salida-especial',
  },
];
</script>

<template>
  <div class="text-sm print:hidden">
    <p>La mercadería volvió a la existencia. Si no está en la bodega, registre el documento que corresponde.</p>
    <span v-for="enlace in ENLACES" :key="enlace.ruta" v-permiso="enlace.permiso" class="mr-4 inline-block">
      <RouterLink
        :to="{ name: enlace.ruta }"
        class="inline-flex min-h-11 items-center font-medium text-campo-700 underline dark:text-campo-300"
      >
        {{ enlace.texto }}
      </RouterLink>
    </span>
  </div>
</template>
