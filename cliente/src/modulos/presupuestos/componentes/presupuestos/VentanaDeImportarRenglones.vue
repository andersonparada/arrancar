<script setup lang="ts">
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import type { EstadoDeImportacion } from '@/modulos/core/composables/intercambio/usar-intercambio';

/** Importar renglones agrega, no reemplaza: se dice antes, porque el archivo exportado se puede volver a subir. */
defineProps<{ estado: EstadoDeImportacion }>();
const emit = defineEmits<{ elegir: [archivo: File]; plantilla: []; importar: []; cerrar: [] }>();
</script>

<template>
  <VentanaDeImportacion
    :estado="estado"
    titulo="Importar al presupuesto"
    @elegir="emit('elegir', $event)"
    @plantilla="emit('plantilla')"
    @importar="emit('importar')"
    @cerrar="emit('cerrar')"
  >
    <template #aviso>
      <p class="rounded-lg bg-trigo-100 px-3 py-2 text-tierra-900" role="note">
        Lo del archivo <strong>se agrega</strong> a lo que ya está anotado, no lo reemplaza. Si sube el mismo archivo
        que exportó, cada monto quedará dos veces.
      </p>
    </template>
  </VentanaDeImportacion>
</template>
