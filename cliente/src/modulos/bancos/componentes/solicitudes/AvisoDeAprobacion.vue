<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next';
import {
  textoDeAprobacionRequerida,
  type DetallesDeAprobacion,
} from '../../composables/solicitudes/edicion-de-solicitud';
import { TEXTOS_DE_APROBACIONES } from '../../textos-de-aprobaciones';

/** Lo que dice la ventana de registrar cuando el servidor responde que el pago necesita aprobación. */
defineProps<{ detalles: DetallesDeAprobacion }>();
</script>

<template>
  <div
    class="mt-4 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
    role="alert"
  >
    <ShieldCheck class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div class="min-w-0 space-y-1">
      <p class="font-semibold">Este pago necesita aprobación</p>
      <p>{{ textoDeAprobacionRequerida(detalles) }}</p>
      <p class="text-xs">{{ TEXTOS_DE_APROBACIONES.noSustituyeFirmas }}</p>
    </div>
  </div>
</template>
