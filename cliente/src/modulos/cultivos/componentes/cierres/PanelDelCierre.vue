<script setup lang="ts">
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { detallesDeCierre } from '../../composables/cierres/detalles-de-cierre';
import type { usarCierreVigente } from '../../composables/cierres/usar-cierre-vigente';

/** La pestaña «Cierre»: lo que liquidó el cierre del ciclo y cómo se midió su costo (solo con `costos.ver`). */
const props = defineProps<{ vigente: ReturnType<typeof usarCierreVigente> }>();
const { cierre, cargando, fallo } = props.vigente;
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ fallo }}</p>
  <DatosDelRegistro v-else-if="cierre" :detalles="detallesDeCierre(cierre)" />
</template>
