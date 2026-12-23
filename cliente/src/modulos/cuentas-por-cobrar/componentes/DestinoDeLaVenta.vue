<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { enlaceDelDocumento, notaDelDocumento, textoDelDestino } from '../composables/destino-de-la-venta';
import type { Venta } from '../servicios/ventas.api';

/** Qué pasó con la mercadería de una venta anulada y los documentos de Inventarios que dejó. */
const props = defineProps<{ venta: Venta }>();
const sesion = usarSesion();
const destino = computed(() => textoDelDestino(props.venta));
const documentos = computed(() =>
  props.venta.documentosDeInventario.map((documento) => ({
    ...enlaceDelDocumento(documento),
    id: documento.documentoId,
    nota: notaDelDocumento(documento),
  })),
);
</script>

<template>
  <TarjetaBase v-if="destino" class="print:hidden">
    <h2 class="font-semibold">Qué pasó con la mercadería</h2>
    <p class="mt-1 text-sm">{{ destino }}</p>
    <ul v-if="documentos.length" class="mt-2 space-y-1 text-sm">
      <li v-for="documento in documentos" :key="documento.id" class="flex flex-wrap items-center gap-x-2">
        <RouterLink
          v-if="sesion.puede(documento.permiso)"
          :to="documento.ruta"
          class="inline-flex min-h-11 items-center font-medium text-campo-700 underline dark:text-campo-300"
        >
          {{ documento.texto }}
        </RouterLink>
        <span v-else>{{ documento.texto }}</span>
        <span v-if="documento.nota" class="text-amber-800 dark:text-amber-200">{{ documento.nota }}</span>
      </li>
    </ul>
  </TarjetaBase>
</template>
