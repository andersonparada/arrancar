<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import FraseDeQuien from '@/modulos/core/componentes/FraseDeQuien.vue';
import { FORMULARIO_DE_DOCUMENTO as textos } from '../../textos-del-registro';

/** Ningún módulo de destino está activo: no se pueden registrar facturas. Lo registrado se sigue viendo. */
</script>

<template>
  <p
    class="mb-4 flex gap-2 rounded-2xl bg-trigo-300/40 p-4 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300"
    role="status"
  >
    <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <span>{{ textos.sinDestinos }} <FraseDeQuien quien="soporte" /></span>
  </p>
</template>
