<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink, useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import {
  fraseDeAnulacionesPasadas,
  RUTA_DEL_REPORTE_DE_FACTURAS,
} from '../../composables/factura-electronica/anulaciones-pasadas';
import { usarAnulacionesPasadas } from '../../composables/factura-electronica/usar-anulaciones-pasadas';

const ruta = useRoute();
const { aviso, darPorVisto } = usarAnulacionesPasadas();
</script>

<template>
  <div
    v-if="aviso"
    role="status"
    class="mb-6 flex flex-wrap items-start gap-3 rounded-xl border border-trigo-500 bg-trigo-300/30 p-4 text-sm text-tierra-900 print:hidden dark:bg-trigo-500/20 dark:text-tierra-100"
  >
    <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div class="min-w-0 flex-1">
      <p class="font-medium">{{ fraseDeAnulacionesPasadas(aviso) }}</p>
      <RouterLink
        v-if="ruta.path !== RUTA_DEL_REPORTE_DE_FACTURAS"
        :to="RUTA_DEL_REPORTE_DE_FACTURAS"
        class="mt-1 inline-block font-medium underline underline-offset-2"
      >
        Ver quién, cuándo y por qué
      </RouterLink>
    </div>
    <BotonBase variante="secundario" @click="darPorVisto">Entendido</BotonBase>
  </div>
</template>
