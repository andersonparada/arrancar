<script setup lang="ts">
import { RouterLink } from 'vue-router';

/**
 * El ciclo ya cerró y el producto es un subproducto (por ejemplo el rastrojo): no entra como cosecha. Se dice qué hacer
 * y se ofrece ir a registrarlo como entrada en Inventarios.
 */
</script>

<template>
  <div class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200" role="alert">
    <p>
      El ciclo ya está cerrado, así que este subproducto no se puede registrar como cosecha. Puede reabrir el ciclo o
      registrarlo como una entrada en Inventarios.
    </p>
    <RouterLink
      v-permiso="'inventarios.entradas.crear'"
      :to="{ name: 'inventarios.movimientos.entrada' }"
      class="mt-2 inline-block rounded font-medium underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
    >
      Registrar como entrada en Inventarios
    </RouterLink>
  </div>
</template>
