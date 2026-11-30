<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { FORMULARIO_DE_DOCUMENTO as textos } from '../../textos-del-registro';

/** Ningún módulo de destino (cuentas por pagar, caja chica…) está activo: no se puede registrar el documento. */
</script>

<template>
  <p
    class="mb-4 flex gap-2 rounded-2xl bg-trigo-300/40 p-4 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300"
    role="status"
  >
    <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <span>{{ textos.sinDestinos }}</span>
  </p>
</template>
