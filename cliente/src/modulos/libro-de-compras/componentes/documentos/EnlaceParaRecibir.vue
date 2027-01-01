<script setup lang="ts">
import { PackageCheck } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarEnlaceParaRecibir } from '../../composables/documentos/usar-enlace-para-recibir';
import type { FichaDeDocumento } from '../../servicios/documentos.api';

/** El paso que sigue de una factura o un recibo con mercadería: ingresarlo a una bodega. Solo con Inventarios encendido. */
const props = defineProps<{ ficha: FichaDeDocumento }>();
const ruta = usarEnlaceParaRecibir(() => props.ficha);
</script>

<template>
  <div v-if="ruta" class="space-y-2">
    <p class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Todavía no está en la bodega</p>
    <RouterLink
      :to="ruta"
      class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-campo-700 px-4 text-sm font-medium text-white hover:bg-campo-800 dark:bg-campo-600 dark:hover:bg-campo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-campo-500"
    >
      <PackageCheck class="size-4" aria-hidden="true" />
      Recibirla en la bodega
    </RouterLink>
  </div>
</template>
