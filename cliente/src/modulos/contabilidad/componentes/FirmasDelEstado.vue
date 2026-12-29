<script setup lang="ts">
import type { FirmantesDelEstado } from '../servicios/estados.api';

/** Los espacios de firma al pie del estado (C. Com. art. 374): la línea siempre sale; debajo, el nombre solo si el inicio lo tiene. */
defineProps<{ firmantes: FirmantesDelEstado }>();
</script>

<template>
  <section
    class="mt-10 grid gap-10 break-inside-avoid sm:grid-cols-2 print:mt-4 print:break-before-avoid"
    aria-label="Firmas"
  >
    <div>
      <div class="h-10 border-b border-tierra-500" aria-hidden="true" />
      <p v-if="firmantes.representante" class="mt-1 text-sm font-medium">{{ firmantes.representante }}</p>
      <p class="text-xs text-tierra-600 dark:text-tierra-300 print:text-black">Propietario o representante legal</p>
    </div>
    <div>
      <div class="h-10 border-b border-tierra-500" aria-hidden="true" />
      <p v-if="firmantes.contador" class="mt-1 text-sm font-medium">{{ firmantes.contador }}</p>
      <p class="text-xs text-tierra-600 dark:text-tierra-300 print:text-black">
        Contador<template v-if="firmantes.registroDelContador">
          · Registro {{ firmantes.registroDelContador }}</template
        >
      </p>
    </div>
  </section>
</template>
