<script setup lang="ts">
import type { AvisoDeBaja } from '../../servicios/bajas.api';

/** Los avisos que da el servidor al registrar o leer una baja: se leen, nunca bloquean. */
defineProps<{ avisos: AvisoDeBaja[] }>();
</script>

<template>
  <section v-if="avisos.length > 0" aria-label="Avisos" class="space-y-2 text-sm print:hidden">
    <h3 class="font-medium">Tenga en cuenta</h3>
    <ul class="space-y-2">
      <li
        v-for="aviso in avisos"
        :key="aviso.codigo"
        class="rounded-xl bg-trigo-300/30 p-3 ring-1 ring-trigo-500/40 dark:bg-trigo-500/10"
      >
        {{ aviso.mensaje }}
      </li>
    </ul>
  </section>
</template>
