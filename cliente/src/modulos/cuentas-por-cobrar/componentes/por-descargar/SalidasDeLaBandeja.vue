<script setup lang="ts">
import { RouterLink } from 'vue-router';

/** Si no alcanza, solo hay tres salidas (§7.4): la compra real, un ajuste o conteo con soporte, o anular la venta. */
const enlace = 'font-semibold underline';
</script>

<template>
  <details class="rounded-lg bg-tierra-50 p-3 text-sm dark:bg-tierra-800">
    <summary class="cursor-pointer font-medium">¿No alcanza la existencia? Qué hacer</summary>
    <ul class="mt-2 list-disc space-y-1 pl-5">
      <li>
        Si la mercadería ya estaba y faltó ingresarla, registre la compra real con su fecha real, anterior o igual a la
        venta.
        <RouterLink v-permiso="'inventarios.entradas.crear'" :class="enlace" to="/inventarios/movimientos/entrada">
          Registrar una entrada
        </RouterLink>
      </li>
      <li>
        Si había más de lo registrado, haga un ajuste o un conteo, con su causa y soporte.
        <RouterLink v-permiso="'inventarios.ajustes.crear'" :class="enlace" to="/inventarios/ajustes/nuevo">
          Hacer un ajuste
        </RouterLink>
      </li>
      <li>Si la venta fue un error, ábrala desde su número y anúlela.</li>
    </ul>
    <p class="mt-2 font-medium">Nunca cambie la fecha de una compra para que cuadre.</p>
  </details>
</template>
