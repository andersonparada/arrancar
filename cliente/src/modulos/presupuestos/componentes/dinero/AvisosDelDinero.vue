<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { textoDeAviso } from '../../composables/dinero/textos-de-dinero';

/** Lo que hay que saber para leer las cifras. */
defineProps<{ avisos: string[] }>();
const sesion = usarSesion();
</script>

<template>
  <section class="space-y-1 text-sm" aria-label="Tenga en cuenta">
    <h2 class="font-semibold">Tenga en cuenta</h2>
    <ul class="list-disc space-y-1 pl-5">
      <li v-for="aviso in avisos" :key="aviso">{{ textoDeAviso(aviso) }}</li>
      <li v-if="!sesion.moduloActivo('compras')">Las órdenes y lo recibido sin factura todavía no se cuentan.</li>
    </ul>
    <p class="print:hidden">
      <RouterLink
        v-permiso="'presupuestos.presupuestos.ver'"
        class="font-medium underline"
        to="/presupuestos/presupuestos"
      >
        Ir a Presupuestos
      </RouterLink>
    </p>
  </section>
</template>
