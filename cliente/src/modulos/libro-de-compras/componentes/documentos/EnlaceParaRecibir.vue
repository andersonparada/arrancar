<script setup lang="ts">
import { computed } from 'vue';
import { PackageCheck } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { rutaParaRecibirEnBodega } from '../../composables/documentos/para-recibir-en-bodega';
import type { FichaDeDocumento } from '../../servicios/documentos.api';

/** El paso que sigue de una factura con mercadería: ingresarla a una bodega. Solo con Inventarios encendido. */
const props = defineProps<{ ficha: FichaDeDocumento }>();
const sesion = usarSesion();
const ruta = computed(() => (sesion.moduloActivo('inventarios') ? rutaParaRecibirEnBodega(props.ficha) : null));
</script>

<template>
  <div v-if="ruta" v-permiso="'inventarios.recepciones.ver'">
    <RouterLink
      :to="ruta"
      class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-campo-700 px-4 text-sm font-medium text-white hover:bg-campo-800 dark:bg-campo-600 dark:hover:bg-campo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-campo-500"
    >
      <PackageCheck class="size-4" aria-hidden="true" />
      Recibirla en la bodega
    </RouterLink>
  </div>
</template>
